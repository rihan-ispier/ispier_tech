-- Resource Management enhancements: office country/currency, resource status, equipment quantity, updated_at

ALTER TABLE offices
  ADD COLUMN IF NOT EXISTS country  text,
  ADD COLUMN IF NOT EXISTS currency text;

ALTER TABLE rooms
  ADD COLUMN IF NOT EXISTS status     text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'maintenance', 'inactive')),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

UPDATE rooms
  SET status = CASE WHEN is_active THEN 'available' ELSE 'inactive' END
  WHERE status = 'available' AND is_active = false;

ALTER TABLE equipment
  ADD COLUMN IF NOT EXISTS total_quantity integer NOT NULL DEFAULT 1 CHECK (total_quantity >= 1),
  ADD COLUMN IF NOT EXISTS status         text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'maintenance', 'inactive')),
  ADD COLUMN IF NOT EXISTS updated_at     timestamptz NOT NULL DEFAULT now();

UPDATE equipment
  SET status = CASE WHEN is_active THEN 'available' ELSE 'inactive' END
  WHERE status = 'available' AND is_active = false;
