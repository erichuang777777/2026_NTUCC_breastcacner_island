-- A null profile is an anonymized admission sample, retained for the next estimates.
CREATE TABLE IF NOT EXISTS control_queue (
 ticket BIGSERIAL PRIMARY KEY,
 profile_id TEXT UNIQUE REFERENCES resident_profiles(id) ON DELETE CASCADE,
 day TEXT NOT NULL,
 last_seen DOUBLE PRECISION NOT NULL
);
