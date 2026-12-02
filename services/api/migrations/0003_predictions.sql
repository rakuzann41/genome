ALTER TABLE jobs ADD COLUMN science_status text NOT NULL DEFAULT 'pending' CHECK (science_status IN ('pending','predicting','completed','failed'));
ALTER TABLE jobs ADD COLUMN predictions jsonb;
ALTER TABLE jobs ADD COLUMN science_error text;
ALTER TABLE jobs ADD COLUMN science_updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE jobs ADD COLUMN explanation text;
