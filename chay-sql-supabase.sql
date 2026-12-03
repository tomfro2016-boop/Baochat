ALTER TABLE conversations ADD COLUMN IF NOT EXISTS folder text;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS starred boolean NOT NULL DEFAULT false;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS archived boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS conversations_user_folder_idx ON conversations (user_id, folder);
