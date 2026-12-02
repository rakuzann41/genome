CREATE TABLE uploads (
    id uuid PRIMARY KEY,
    variants jsonb NOT NULL CHECK (jsonb_typeof(variants) = 'array' AND jsonb_array_length(variants) BETWEEN 1 AND 100),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE jobs (
    id uuid PRIMARY KEY,
    upload_id uuid NOT NULL REFERENCES uploads(id) ON DELETE CASCADE,
    variant_index integer NOT NULL CHECK (variant_index >= 0 AND variant_index < 100),
    status text NOT NULL DEFAULT 'queued' CHECK (status = 'queued'),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(upload_id, variant_index)
);

CREATE INDEX uploads_created_at_idx ON uploads(created_at);
