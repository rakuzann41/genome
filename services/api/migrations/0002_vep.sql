ALTER TABLE jobs DROP CONSTRAINT jobs_status_check;
ALTER TABLE jobs ADD CONSTRAINT jobs_status_check CHECK (status IN ('queued','annotating','completed','failed'));
ALTER TABLE jobs ADD COLUMN vep jsonb;
ALTER TABLE jobs ADD COLUMN error text;
ALTER TABLE jobs ADD COLUMN reference_checked boolean NOT NULL DEFAULT false;
ALTER TABLE jobs ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
