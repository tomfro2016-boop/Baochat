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

-- Đợt 25: chatbot con
CREATE TABLE IF NOT EXISTS bots (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name          text NOT NULL,
  emoji         text NOT NULL DEFAULT '🤖',
  tagline       text NOT NULL DEFAULT '',
  intro         text NOT NULL DEFAULT '',
  personality   text NOT NULL DEFAULT '',
  instructions  text NOT NULL DEFAULT '',
  greeting      text NOT NULL DEFAULT '',
  starters      jsonb NOT NULL DEFAULT '[]'::jsonb,
  ui_mode       text NOT NULL DEFAULT 'default' CHECK (ui_mode IN ('default','html')),
  html          text,
  is_public     boolean NOT NULL DEFAULT false,
  uses          integer NOT NULL DEFAULT 0,
  reports       integer NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bots_public_idx ON bots (is_public, uses DESC);
CREATE INDEX IF NOT EXISTS bots_owner_idx ON bots (owner_id, updated_at DESC);
CREATE TABLE IF NOT EXISTS bot_reports (
  bot_id   uuid NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  user_id  uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (bot_id, user_id)
);

-- Đợt 26: phân loại, ảnh bìa, tác giả, xếp hạng chatbot
ALTER TABLE bots ADD COLUMN IF NOT EXISTS categories text[] NOT NULL DEFAULT '{}';
ALTER TABLE bots ADD COLUMN IF NOT EXISTS persona text NOT NULL DEFAULT '';
ALTER TABLE bots ADD COLUMN IF NOT EXISTS cover text;
ALTER TABLE bots ADD COLUMN IF NOT EXISTS likes integer NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS bots_cat_idx ON bots USING gin (categories);
CREATE TABLE IF NOT EXISTS bot_likes (
  bot_id uuid NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (bot_id, user_id)
);
CREATE TABLE IF NOT EXISTS bot_uses (
  bot_id uuid NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  day date NOT NULL,
  n integer NOT NULL DEFAULT 0,
  PRIMARY KEY (bot_id, day)
);
CREATE TABLE IF NOT EXISTS author_profiles (
  id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  pen_name text NOT NULL DEFAULT '',
  bio text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);
