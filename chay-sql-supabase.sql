ALTER TABLE conversations ADD COLUMN IF NOT EXISTS folder text;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS starred boolean NOT NULL DEFAULT false;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS archived boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS conversations_user_folder_idx ON conversations (user_id, folder);

-- Dot 22: thư viện tệp (yêu thích)
ALTER TABLE files ADD COLUMN IF NOT EXISTS starred boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS files_user_starred_idx ON files (user_id, starred, created_at DESC);

-- Đợt 22: thư viện tệp (yêu thích) và dự án
ALTER TABLE files ADD COLUMN IF NOT EXISTS starred boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS messages_attachments_gin ON messages USING gin (attachments jsonb_path_ops);
CREATE TABLE IF NOT EXISTS projects (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name          text NOT NULL,
  instructions  text NOT NULL DEFAULT '',
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, name)
);
