ALTER TABLE jobs ADD COLUMN clinvar_status text NOT NULL DEFAULT 'pending'
 CHECK (clinvar_status IN ('pending','fetching','found','not_found','failed'));
ALTER TABLE jobs ADD COLUMN clinvar jsonb;
ALTER TABLE jobs ADD COLUMN clinvar_error text;
ALTER TABLE jobs ADD COLUMN clinvar_updated_at timestamptz NOT NULL DEFAULT now();
CREATE TABLE clinvar_cache (
 spdi text PRIMARY KEY,
 result jsonb NOT NULL,
 fetched_at timestamptz NOT NULL DEFAULT now()
);
