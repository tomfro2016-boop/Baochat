CREATE TABLE IF NOT EXISTS life_shares (
  token          text PRIMARY KEY,
  user_id        uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  kinds          text[] NOT NULL DEFAULT '{event}',
  include_notes  boolean NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now()
);
