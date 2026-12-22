-- Company join codes and pending role requests for self-service signup

ALTER TABLE companies
  ADD COLUMN IF NOT EXISTS join_code text;

UPDATE companies
  SET join_code = upper(substr(md5(random()::text || id::text), 1, 12))
  WHERE join_code IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS companies_join_code_uq
  ON companies (join_code)
  WHERE join_code IS NOT NULL;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS requested_role user_role;
