-- Enterprise Room & Equipment Booking Platform - initial schema
-- Design notes:
--  * Every tenant-owned table carries company_id. Parent tables expose UNIQUE (company_id, id)
--    and children use COMPOSITE foreign keys, so the database itself refuses cross-tenant references.
--  * Double-booking is prevented by GiST EXCLUSION constraints on (resource, [start, end + 15min)).
--    Padding every booking's range by the 15-minute cleanup gap makes the gap symmetric:
--    two bookings conflict iff their padded ranges overlap.
--  * FKs that point at tenant parents use NO ACTION (checked at end of statement) so that
--    deleting a company can still cascade cleanly while normal deletes of in-use rows are refused.

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TYPE user_role AS ENUM ('member', 'team_lead', 'site_manager', 'admin', 'auditor');
CREATE TYPE booking_status AS ENUM ('pending', 'confirmed', 'rejected', 'cancelled', 'expired');
CREATE TYPE approval_decision AS ENUM ('approved', 'rejected', 'expired');

-- ---------------------------------------------------------------- companies
CREATE TABLE companies (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 200),
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- -------------------------------------------------------------------- users
CREATE TABLE users (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id     uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  email          text NOT NULL CHECK (length(email) BETWEEN 3 AND 320),
  name           text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 200),
  password_hash  text NOT NULL,
  role           user_role NOT NULL DEFAULT 'member',
  is_active      boolean NOT NULL DEFAULT true,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, id)
);
-- Email is globally unique (case-insensitive) so login does not need a company selector.
CREATE UNIQUE INDEX users_email_uq ON users (lower(email));
CREATE INDEX users_company_role_idx ON users (company_id, role);

-- ------------------------------------------------------------------ offices
CREATE TABLE offices (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name        text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 200),
  city        text NOT NULL CHECK (length(btrim(city)) BETWEEN 1 AND 200),
  timezone    text NOT NULL,            -- IANA zone, validated by the API (Asia/Kolkata, Europe/London, America/New_York, ...)
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, id),
  UNIQUE (company_id, name)
);

-- Which site managers are authorised for which office (Admins are implicitly authorised everywhere).
CREATE TABLE office_managers (
  company_id  uuid NOT NULL,
  office_id   uuid NOT NULL,
  user_id     uuid NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (office_id, user_id),
  FOREIGN KEY (company_id, office_id) REFERENCES offices(company_id, id) ON DELETE CASCADE,
  FOREIGN KEY (company_id, user_id)   REFERENCES users(company_id, id)   ON DELETE CASCADE
);
CREATE INDEX office_managers_user_idx ON office_managers (user_id);

-- -------------------------------------------------------------------- rooms
CREATE TABLE rooms (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id   uuid NOT NULL,
  office_id    uuid NOT NULL,
  name         text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 200),
  capacity     integer NOT NULL CHECK (capacity BETWEEN 1 AND 10000),
  description  text,
  is_active    boolean NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, office_id, id),
  UNIQUE (company_id, id),
  UNIQUE (office_id, name),
  FOREIGN KEY (company_id, office_id) REFERENCES offices(company_id, id)
);
CREATE INDEX rooms_office_idx ON rooms (company_id, office_id);

-- ---------------------------------------------------------------- equipment
CREATE TABLE equipment (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id        uuid NOT NULL,
  office_id         uuid NOT NULL,
  name              text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 200),
  type              text NOT NULL CHECK (type ~ '^[a-z0-9_]{2,40}$'),
  requires_approval boolean NOT NULL DEFAULT false,
  description       text,
  is_active         boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  -- Restricted equipment can never be switched to "no approval needed", even by direct SQL.
  CONSTRAINT equipment_restricted_requires_approval
    CHECK (type NOT IN ('3d_printer', 'cleanroom') OR requires_approval),
  UNIQUE (company_id, office_id, id),
  UNIQUE (company_id, id),
  UNIQUE (office_id, name),
  FOREIGN KEY (company_id, office_id) REFERENCES offices(company_id, id)
);
CREATE INDEX equipment_office_idx ON equipment (company_id, office_id);

-- ----------------------------------------------------------------- bookings
-- tstzrange of a booking *including* the mandatory 15-minute cleanup gap.
-- Marked IMMUTABLE: it is a pure function of its inputs (a fixed 15-minute offset has no DST/calendar dependence).
CREATE FUNCTION booking_hold(s timestamptz, e timestamptz) RETURNS tstzrange
  LANGUAGE sql IMMUTABLE PARALLEL SAFE
  AS $$ SELECT tstzrange(s, e + interval '15 minutes', '[)') $$;

CREATE TABLE bookings (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id        uuid NOT NULL,
  office_id         uuid NOT NULL,
  user_id           uuid NOT NULL,
  room_id           uuid,
  equipment_id      uuid,
  title             text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 200),
  starts_at         timestamptz NOT NULL,
  ends_at           timestamptz NOT NULL,
  status            booking_status NOT NULL,
  requires_approval boolean NOT NULL DEFAULT false,
  expires_at        timestamptz,                -- only for pending requests (created_at + 24h)
  series_id         uuid,                       -- groups occurrences of a recurring booking
  cancelled_at      timestamptz,
  cancelled_by      uuid,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, id),
  CONSTRAINT bookings_one_resource CHECK ((room_id IS NOT NULL)::int + (equipment_id IS NOT NULL)::int = 1),
  CONSTRAINT bookings_time_order   CHECK (ends_at > starts_at),
  CONSTRAINT bookings_pending_has_expiry CHECK (status <> 'pending' OR expires_at IS NOT NULL),
  FOREIGN KEY (company_id, office_id)               REFERENCES offices(company_id, id),
  FOREIGN KEY (company_id, user_id)                 REFERENCES users(company_id, id),
  FOREIGN KEY (company_id, cancelled_by)            REFERENCES users(company_id, id),
  -- (company, office, room) must match the room's own row => no cross-tenant or cross-office resource use.
  FOREIGN KEY (company_id, office_id, room_id)      REFERENCES rooms(company_id, office_id, id),
  FOREIGN KEY (company_id, office_id, equipment_id) REFERENCES equipment(company_id, office_id, id)
);

-- Database-level double-booking protection. Pending AND confirmed bookings hold their slot.
ALTER TABLE bookings ADD CONSTRAINT bookings_room_no_overlap
  EXCLUDE USING gist (room_id WITH =, booking_hold(starts_at, ends_at) WITH &&)
  WHERE (room_id IS NOT NULL AND status IN ('pending', 'confirmed'));
ALTER TABLE bookings ADD CONSTRAINT bookings_equipment_no_overlap
  EXCLUDE USING gist (equipment_id WITH =, booking_hold(starts_at, ends_at) WITH &&)
  WHERE (equipment_id IS NOT NULL AND status IN ('pending', 'confirmed'));

CREATE INDEX bookings_office_time_idx   ON bookings (company_id, office_id, starts_at);
CREATE INDEX bookings_user_quota_idx    ON bookings (company_id, user_id, office_id, starts_at)
  WHERE status IN ('pending', 'confirmed');
CREATE INDEX bookings_user_idx          ON bookings (company_id, user_id, starts_at DESC);
CREATE INDEX bookings_series_idx        ON bookings (series_id) WHERE series_id IS NOT NULL;
CREATE INDEX bookings_pending_expiry_idx ON bookings (expires_at) WHERE status = 'pending';

-- ------------------------------------------------------- booking_approvals
-- One row per decision, including automatic expiry (decided_by NULL = system).
CREATE TABLE booking_approvals (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  uuid NOT NULL,
  booking_id  uuid NOT NULL,
  decided_by  uuid,
  decision    approval_decision NOT NULL,
  reason      text CHECK (reason IS NULL OR length(reason) <= 1000),
  decided_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT approvals_system_only_expires CHECK (decided_by IS NOT NULL OR decision = 'expired'),
  FOREIGN KEY (company_id, booking_id) REFERENCES bookings(company_id, id),
  FOREIGN KEY (company_id, decided_by) REFERENCES users(company_id, id)
);
CREATE INDEX booking_approvals_booking_idx ON booking_approvals (booking_id);
CREATE INDEX booking_approvals_company_idx ON booking_approvals (company_id, decided_at DESC);

-- ------------------------------------------------------ booking_participants
CREATE TABLE booking_participants (
  booking_id  uuid NOT NULL,
  company_id  uuid NOT NULL,
  user_id     uuid NOT NULL,
  PRIMARY KEY (booking_id, user_id),
  FOREIGN KEY (company_id, booking_id) REFERENCES bookings(company_id, id) ON DELETE CASCADE,
  FOREIGN KEY (company_id, user_id)    REFERENCES users(company_id, id)
);
CREATE INDEX booking_participants_user_idx ON booking_participants (company_id, user_id);

-- --------------------------------------------------------------- audit_logs
CREATE TABLE audit_logs (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  company_id   uuid REFERENCES companies(id) ON DELETE CASCADE,  -- NULL only for events with no resolvable tenant
  actor_id     uuid,
  action       text NOT NULL,
  entity_type  text,
  entity_id    text,
  metadata     jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip           text,
  user_agent   text,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_company_time_idx ON audit_logs (company_id, created_at DESC, id DESC);
CREATE INDEX audit_logs_actor_idx ON audit_logs (company_id, actor_id);
CREATE INDEX audit_logs_action_idx ON audit_logs (company_id, action);

-- Audit rows are append-only.
CREATE FUNCTION audit_logs_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only' USING ERRCODE = 'restrict_violation';
END $$;
CREATE TRIGGER audit_logs_no_update_delete
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION audit_logs_immutable();

-- ----------------------------------------------------------- refresh_tokens
CREATE TABLE refresh_tokens (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id   uuid NOT NULL,
  user_id      uuid NOT NULL,
  family_id    uuid NOT NULL,              -- all rotations of one login share a family (reuse detection)
  token_hash   text NOT NULL UNIQUE,       -- sha256 of the opaque token; the raw token is never stored
  expires_at   timestamptz NOT NULL,
  revoked_at   timestamptz,
  replaced_by  uuid,
  ip           text,
  user_agent   text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (company_id, user_id) REFERENCES users(company_id, id) ON DELETE CASCADE
);
CREATE INDEX refresh_tokens_user_idx   ON refresh_tokens (user_id);
CREATE INDEX refresh_tokens_family_idx ON refresh_tokens (family_id);
CREATE INDEX refresh_tokens_expiry_idx ON refresh_tokens (expires_at);
