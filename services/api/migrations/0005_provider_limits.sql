CREATE TABLE provider_usage (
 provider text NOT NULL,
 day date NOT NULL,
 requests integer NOT NULL CHECK(requests >= 0),
 PRIMARY KEY(provider,day)
);
