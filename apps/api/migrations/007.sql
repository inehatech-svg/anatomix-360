CREATE TABLE department (
  org text REFERENCES institution,
  id uuid DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 80),
  version integer NOT NULL DEFAULT 1,
  PRIMARY KEY(org,id)
);
CREATE UNIQUE INDEX department_names ON department(org,lower(title));
ALTER TABLE member
  ADD COLUMN enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN reset_required boolean NOT NULL DEFAULT false,
  ADD COLUMN display_name text NOT NULL DEFAULT '',
  ADD COLUMN department uuid,
  ADD COLUMN version integer NOT NULL DEFAULT 1,
  ADD FOREIGN KEY (org,department) REFERENCES department(org,id);
CREATE INDEX member_sessions ON session(org,actor);
-- Require a fresh login before exercising newly granted account management.
DELETE FROM session WHERE role='admin';
INSERT INTO migration VALUES(7);
