ALTER TABLE jobs ADD COLUMN gnomad_status text NOT NULL DEFAULT 'pending'
 CHECK (gnomad_status IN ('pending','fetching','found','not_found','unsupported','failed'));
ALTER TABLE jobs ADD COLUMN gnomad jsonb;
ALTER TABLE jobs ADD COLUMN gnomad_error text;
ALTER TABLE jobs ADD COLUMN gnomad_updated_at timestamptz NOT NULL DEFAULT now();
CREATE TABLE gnomad_cache (
 variant_id text PRIMARY KEY,
 result jsonb NOT NULL,
 fetched_at timestamptz NOT NULL DEFAULT now()
);
