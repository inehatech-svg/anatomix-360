CREATE TABLE IF NOT EXISTS migration(version integer PRIMARY KEY, installed timestamptz DEFAULT now());
CREATE TABLE institution (id text PRIMARY KEY);
CREATE TABLE member (org text REFERENCES institution, username text, hash text NOT NULL, roles text[] NOT NULL, privileges text[] NOT NULL DEFAULT '{}', PRIMARY KEY(org,username));
CREATE TABLE session (token text PRIMARY KEY, org text, actor text, role text NOT NULL, expires timestamptz NOT NULL, FOREIGN KEY(org,actor) REFERENCES member);
CREATE TABLE audit(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), at timestamptz DEFAULT now(), org text REFERENCES institution, actor text, role text, action text NOT NULL, entity text, outcome text, correlation uuid NOT NULL, reason text);
CREATE FUNCTION forbid_change() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'append only'; END $$;
CREATE TRIGGER protect BEFORE UPDATE OR DELETE ON audit FOR EACH ROW EXECUTE FUNCTION forbid_change();
CREATE TABLE receipt(org text, actor text, role text, key uuid, digest text NOT NULL, result jsonb NOT NULL, PRIMARY KEY(org,actor,role,key), FOREIGN KEY(org,actor) REFERENCES member);
INSERT INTO migration VALUES(1);