-- Baochat database schema (PostgreSQL 13+). Idempotent: có thể chạy lại nhiều lần.

CREATE TABLE IF NOT EXISTS users (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seq                bigserial UNIQUE,                       -- số thứ tự -> mã công khai BC-000001
  email              text NOT NULL UNIQUE,                   -- luôn lưu chữ thường
  email_verified     boolean NOT NULL DEFAULT false,
  password_hash      text,
  google_sub         text UNIQUE,
  display_name       text NOT NULL,
  avatar_file_id     uuid,
  role               text NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  status             text NOT NULL DEFAULT 'active' CHECK (status IN ('active','blocked')),
  -- token
  token_quota        bigint NOT NULL DEFAULT 0,              -- số token được cấp mỗi chu kỳ (ngẫu nhiên 1000-10000 khi tạo)
  token_balance      bigint NOT NULL DEFAULT 0,
  token_used_cycle   bigint NOT NULL DEFAULT 0,
  token_used_total   bigint NOT NULL DEFAULT 0,
  token_reset_at     timestamptz NOT NULL DEFAULT now(),
  -- tuỳ chọn giao diện / AI
  ui_lang            text NOT NULL DEFAULT 'vi',
  theme              text NOT NULL DEFAULT 'dark',
  accent             text NOT NULL DEFAULT '#F0A528',
  default_mode       text NOT NULL DEFAULT 'casual' CHECK (default_mode IN ('serious','casual','funny','playful')),
  memory_enabled     boolean NOT NULL DEFAULT true,
  use_history        boolean NOT NULL DEFAULT true,
  created_at         timestamptz NOT NULL DEFAULT now(),
  last_seen_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS users_last_seen_idx ON users (last_seen_at);

CREATE TABLE IF NOT EXISTS sessions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  text NOT NULL UNIQUE,
  expires_at  timestamptz NOT NULL,
  user_agent  text,
  ip          text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);

CREATE TABLE IF NOT EXISTS email_tokens (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('verify','reset')),
  token_hash  text NOT NULL UNIQUE,
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS files (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name            text NOT NULL,
  mime            text NOT NULL,
  size            integer NOT NULL,
  data            bytea NOT NULL,
  extracted_text  text,
  purpose         text NOT NULL DEFAULT 'attachment' CHECK (purpose IN ('attachment','avatar')),
  starred         boolean NOT NULL DEFAULT false,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS files_user_idx ON files (user_id);

CREATE TABLE IF NOT EXISTS ai_profiles (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name                text NOT NULL,                 -- tên cấu hình
  ai_name             text NOT NULL DEFAULT 'Baochat',
  style               text NOT NULL DEFAULT 'casual' CHECK (style IN ('serious','casual','funny','playful')),
  humor_level         integer NOT NULL DEFAULT 50 CHECK (humor_level BETWEEN 0 AND 100),
  address_style       text NOT NULL DEFAULT '',      -- cách xưng hô, vd: "gọi tôi là anh, bạn xưng em"
  default_lang        text NOT NULL DEFAULT 'auto',
  custom_instructions text NOT NULL DEFAULT '',
  interests           text NOT NULL DEFAULT '',
  is_active           boolean NOT NULL DEFAULT false,
  created_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ai_profiles_user_idx ON ai_profiles (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS ai_profiles_one_active ON ai_profiles (user_id) WHERE is_active;

CREATE TABLE IF NOT EXISTS memories (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content     text NOT NULL,
  source      text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','auto')),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS memories_user_idx ON memories (user_id);

CREATE TABLE IF NOT EXISTS conversations (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title           text NOT NULL DEFAULT 'Cuộc trò chuyện mới',
  mode            text CHECK (mode IN ('serious','casual','funny','playful')),
  model_id        text,
  search_enabled  boolean NOT NULL DEFAULT false,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS conversations_user_idx ON conversations (user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS messages (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id  uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role             text NOT NULL CHECK (role IN ('user','assistant')),
  content          text NOT NULL,
  attachments      jsonb NOT NULL DEFAULT '[]'::jsonb,   -- [{id,name,mime,size}]
  sources          jsonb NOT NULL DEFAULT '[]'::jsonb,   -- [{title,url,snippet}]
  model            text,
  tokens_in        integer NOT NULL DEFAULT 0,
  tokens_out       integer NOT NULL DEFAULT 0,
  rating           smallint CHECK (rating IN (-1,1)),
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS messages_conv_idx ON messages (conversation_id, created_at);

CREATE TABLE IF NOT EXISTS token_ledger (
  id             bigserial PRIMARY KEY,
  user_id        uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  delta          bigint NOT NULL,           -- âm = tiêu thụ, dương = cấp/reset/điều chỉnh
  balance_after  bigint,
  reason         text NOT NULL,             -- chat | studio | memory | grant | reset | admin_adjust
  model          text,
  ref            text,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS token_ledger_user_idx ON token_ledger (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS providers (
  id           text PRIMARY KEY,            -- openai, anthropic, gemini...
  label        text NOT NULL,
  kind         text NOT NULL CHECK (kind IN ('openai','anthropic')),   -- giao thức API
  base_url     text NOT NULL,
  api_key_env  text NOT NULL,               -- TÊN biến môi trường chứa khóa (không lưu khóa)
  enabled      boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS models (
  id            text PRIMARY KEY,
  provider_id   text NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  model_name    text NOT NULL,
  label         text NOT NULL,
  vision        boolean NOT NULL DEFAULT false,
  max_output    integer NOT NULL DEFAULT 4096,
  multiplier    numeric(6,2) NOT NULL DEFAULT 1,    -- hệ số tính token Baochat
  priority      integer NOT NULL DEFAULT 100,       -- nhỏ hơn = ưu tiên trước (dùng cho fallback)
  enabled       boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS system_settings (
  key    text PRIMARY KEY,
  value  jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS announcements (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title       text NOT NULL,
  body        text NOT NULL,
  active      boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS studio_items (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('website','document','presentation','spreadsheet')),
  title       text NOT NULL,
  prompt      text NOT NULL DEFAULT '',
  payload     jsonb NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS studio_items_user_idx ON studio_items (user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS activity_logs (
  id          bigserial PRIMARY KEY,
  user_id     uuid,
  action      text NOT NULL,
  detail      jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip          text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS activity_logs_time_idx ON activity_logs (created_at DESC);

CREATE TABLE IF NOT EXISTS error_logs (
  id          bigserial PRIMARY KEY,
  source      text NOT NULL,
  message     text NOT NULL,
  detail      jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS error_logs_time_idx ON error_logs (created_at DESC);

CREATE TABLE IF NOT EXISTS rate_limits (
  key           text NOT NULL,
  window_start  timestamptz NOT NULL,
  count         integer NOT NULL DEFAULT 0,
  PRIMARY KEY (key, window_start)
);

-- ===================== Seed cấu hình mặc định =====================
INSERT INTO system_settings (key, value) VALUES
  ('token_reset_interval_hours', '24'),
  ('token_exhausted_wait_hours', '7'),
  ('token_grant_min', '1000000000'),
  ('token_grant_max', '1000000000'),
  ('registration_open', 'true'),
  ('default_model', '"gpt-4o-mini"'),
  ('chat_rate_per_minute', '20'),
  ('max_upload_mb', '10')
ON CONFLICT (key) DO NOTHING;

INSERT INTO providers (id, label, kind, base_url, api_key_env) VALUES
  ('openai',     'OpenAI',     'openai',    'https://api.openai.com/v1', 'OPENAI_API_KEY'),
  ('anthropic',  'Anthropic',  'anthropic', 'https://api.anthropic.com', 'ANTHROPIC_API_KEY'),
  ('gemini',     'Google Gemini', 'openai', 'https://generativelanguage.googleapis.com/v1beta/openai', 'GEMINI_API_KEY'),
  ('deepseek',   'DeepSeek',   'openai',    'https://api.deepseek.com', 'DEEPSEEK_API_KEY'),
  ('openrouter', 'OpenRouter', 'openai',    'https://openrouter.ai/api/v1', 'OPENROUTER_API_KEY')
ON CONFLICT (id) DO NOTHING;

-- Tên model mặc định chỉ là điểm khởi đầu: có thể sửa trong Admin Dashboard > Models
-- khi nhà cung cấp đổi tên model.
INSERT INTO models (id, provider_id, model_name, label, vision, max_output, multiplier, priority) VALUES
  ('gpt-4o-mini',     'openai',    'gpt-4o-mini',        'GPT-4o mini',      true,  8192, 1, 10),
  ('claude-sonnet',   'anthropic', 'claude-sonnet-5-5',  'Claude Sonnet',    true,  8192, 1, 20),
  ('gemini-flash',    'gemini',    'gemini-2.0-flash',   'Gemini Flash',     true,  8192, 1, 30),
  ('deepseek-chat',   'deepseek',  'deepseek-chat',      'DeepSeek Chat',    false, 8192, 1, 40)
ON CONFLICT (id) DO NOTHING;

-- Chia sẻ cuộc trò chuyện bằng liên kết (chỉ đọc)
CREATE TABLE IF NOT EXISTS shared_conversations (
  token            text PRIMARY KEY,
  conversation_id  uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS shared_conv_unique ON shared_conversations (conversation_id);

-- Ghim cuộc trò chuyện
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS pinned boolean NOT NULL DEFAULT false;

-- Trợ lý tùy chỉnh của người dùng
CREATE TABLE IF NOT EXISTS assistants (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name          text NOT NULL,
  instructions  text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS assistants_user_idx ON assistants (user_id);

-- Chia sẻ trợ lý
ALTER TABLE assistants ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '';
ALTER TABLE assistants ADD COLUMN IF NOT EXISTS share_token text;
CREATE UNIQUE INDEX IF NOT EXISTS assistants_token_idx ON assistants (share_token) WHERE share_token IS NOT NULL;
CREATE TABLE IF NOT EXISTS assistant_subs (
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assistant_id  uuid NOT NULL REFERENCES assistants(id) ON DELETE CASCADE,
  created_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, assistant_id)
);

-- Tài liệu nội bộ của trợ lý
CREATE TABLE IF NOT EXISTS assistant_files (
  assistant_id  uuid NOT NULL REFERENCES assistants(id) ON DELETE CASCADE,
  file_id       uuid NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  created_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (assistant_id, file_id)
);

-- Sổ tay cuộc sống: lịch, sinh nhật, cam kết, hóa đơn định kỳ, chi tiêu
CREATE TABLE IF NOT EXISTS life_items (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind        text NOT NULL DEFAULT 'event' CHECK (kind IN ('event','birthday','commitment','due','person','note')),
  title       text NOT NULL,
  note        text NOT NULL DEFAULT '',
  due_date    date NOT NULL,
  due_time    text,
  repeat      text NOT NULL DEFAULT 'none' CHECK (repeat IN ('none','yearly','monthly','daily','weekly')),
  weekdays    smallint[],
  done        boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS life_items_user_idx ON life_items (user_id, due_date);

CREATE TABLE IF NOT EXISTS expenses (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount      bigint NOT NULL CHECK (amount >= 0),
  category    text NOT NULL DEFAULT 'Khác',
  note        text NOT NULL DEFAULT '',
  spent_on    date NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS expenses_user_idx ON expenses (user_id, spent_on DESC);

CREATE TABLE IF NOT EXISTS budgets (
  user_id  uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  monthly  bigint NOT NULL CHECK (monthly >= 0)
);

-- Chia sẻ lịch trong Sổ tay (chỉ đọc)
CREATE TABLE IF NOT EXISTS life_shares (
  token          text PRIMARY KEY,
  user_id        uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  kinds          text[] NOT NULL DEFAULT '{event}',
  include_notes  boolean NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now()
);

-- Chế độ Học bài (phụ huynh bật, PIN để tắt)
CREATE TABLE IF NOT EXISTS study_mode (
  user_id  uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  enabled  boolean NOT NULL DEFAULT false,
  pin_hash text NOT NULL
);

-- Chế độ Khách
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_guest boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS guest_ips (
  id         bigserial PRIMARY KEY,
  ip_hash    text NOT NULL,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS guest_ips_ip_idx ON guest_ips (ip_hash, created_at);

-- Phòng chat nhóm với AI ("AI cãi nhau")
CREATE TABLE IF NOT EXISTS rooms (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id        uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title           text NOT NULL,
  topic           text NOT NULL DEFAULT '',
  share_token     text UNIQUE,
  turn_lock_until timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rooms_owner_idx ON rooms (owner_id);
CREATE TABLE IF NOT EXISTS room_agents (
  id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id  uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  name     text NOT NULL,
  persona  text NOT NULL DEFAULT '',
  position int NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS room_agents_room_idx ON room_agents (room_id, position);
CREATE TABLE IF NOT EXISTS room_members (
  room_id   uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  banned    boolean NOT NULL DEFAULT false,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (room_id, user_id)
);
CREATE INDEX IF NOT EXISTS room_members_user_idx ON room_members (user_id);
CREATE TABLE IF NOT EXISTS room_messages (
  seq        bigserial PRIMARY KEY,
  room_id    uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  kind       text NOT NULL CHECK (kind IN ('user','agent','system')),
  user_id    uuid,
  agent_id   uuid,
  author     text NOT NULL,
  content    text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS room_messages_room_idx ON room_messages (room_id, seq);

-- Đợt 17: thư mục / gắn sao / lưu trữ hội thoại
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS folder text;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS starred boolean NOT NULL DEFAULT false;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS archived boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS conversations_user_folder_idx ON conversations (user_id, folder);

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

-- ===== Liên kết ngân hàng (nhận biến động số dư qua webhook SePay) và Quỹ =====
-- Không lưu mật khẩu ngân hàng. Chỉ lưu băm của token trong URL và băm của API key.
CREATE TABLE IF NOT EXISTS bank_links (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label          text NOT NULL,
  bank           text NOT NULL,
  account_tail   text NOT NULL DEFAULT '',
  token_hash     text NOT NULL UNIQUE,
  key_hash       text NOT NULL,
  active         boolean NOT NULL DEFAULT true,
  last_event_at  timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bank_links_user_idx ON bank_links (user_id);

CREATE TABLE IF NOT EXISTS bank_txns (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  link_id        uuid NOT NULL REFERENCES bank_links(id) ON DELETE CASCADE,
  ext_id         text NOT NULL,
  direction      text NOT NULL CHECK (direction IN ('in','out')),
  amount         bigint NOT NULL CHECK (amount > 0),
  content        text NOT NULL DEFAULT '',
  balance_after  bigint,
  occurred_at    timestamptz NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (link_id, ext_id)
);
CREATE INDEX IF NOT EXISTS bank_txns_user_idx ON bank_txns (user_id, created_at);

CREATE TABLE IF NOT EXISTS funds (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name          text NOT NULL,
  kind          text NOT NULL DEFAULT 'saving' CHECK (kind IN ('saving','shared','emergency','invest','other')),
  target        bigint NOT NULL DEFAULT 0 CHECK (target >= 0),
  note          text NOT NULL DEFAULT '',
  pay_info      text NOT NULL DEFAULT '',
  code          text NOT NULL UNIQUE,          -- mã đưa vào nội dung chuyển khoản để tự ghi nhận góp quỹ
  invite_code   text NOT NULL UNIQUE,          -- mã mời thành viên
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS funds_owner_idx ON funds (owner_id);

CREATE TABLE IF NOT EXISTS fund_members (
  fund_id    uuid NOT NULL REFERENCES funds(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role       text NOT NULL DEFAULT 'member' CHECK (role IN ('owner','member')),
  joined_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (fund_id, user_id)
);
CREATE INDEX IF NOT EXISTS fund_members_user_idx ON fund_members (user_id);

CREATE TABLE IF NOT EXISTS fund_entries (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fund_id      uuid NOT NULL REFERENCES funds(id) ON DELETE CASCADE,
  user_id      uuid REFERENCES users(id) ON DELETE SET NULL,
  kind         text NOT NULL CHECK (kind IN ('in','out')),
  amount       bigint NOT NULL CHECK (amount > 0),
  note         text NOT NULL DEFAULT '',
  source       text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','bank')),
  bank_txn_id  uuid UNIQUE REFERENCES bank_txns(id) ON DELETE SET NULL,
  confirmed    boolean NOT NULL DEFAULT false,
  occurred_on  date NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fund_entries_fund_idx ON fund_entries (fund_id, created_at DESC);

-- ===== Tác vụ AI theo lịch (Đợt 30) =====
CREATE TABLE IF NOT EXISTS ai_tasks (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title         text NOT NULL,
  prompt        text NOT NULL,
  freq          text NOT NULL CHECK (freq IN ('once','daily','weekly','monthly')),
  at_time       text NOT NULL DEFAULT '07:00',          -- HH:MM theo giờ Việt Nam
  weekday       int  CHECK (weekday BETWEEN 0 AND 6),    -- 0 = Chủ nhật
  month_day     int  CHECK (month_day BETWEEN 1 AND 31),
  once_at       timestamptz,
  use_search    boolean NOT NULL DEFAULT false,
  notify_email  boolean NOT NULL DEFAULT false,
  model_id      text,
  active        boolean NOT NULL DEFAULT true,
  next_run_at   timestamptz,
  last_run_at   timestamptz,
  last_status   text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ai_tasks_user_idx ON ai_tasks (user_id);
CREATE INDEX IF NOT EXISTS ai_tasks_due_idx ON ai_tasks (next_run_at) WHERE active;

CREATE TABLE IF NOT EXISTS ai_task_runs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id      uuid NOT NULL REFERENCES ai_tasks(id) ON DELETE CASCADE,
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  started_at   timestamptz NOT NULL DEFAULT now(),
  finished_at  timestamptz,
  status       text NOT NULL CHECK (status IN ('ok','error','skipped')),
  trigger      text NOT NULL DEFAULT 'schedule' CHECK (trigger IN ('schedule','manual')),
  output       text,
  error        text,
  tokens       int NOT NULL DEFAULT 0,
  seen         boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS ai_task_runs_task_idx ON ai_task_runs (task_id, started_at DESC);

-- ===== Tài khoản nhà phát triển, xác minh danh tính, API key (Đợt 31) =====
ALTER TABLE users ADD COLUMN IF NOT EXISTS badge text CHECK (badge IN ('maker','business'));
ALTER TABLE users ADD COLUMN IF NOT EXISTS badge_at timestamptz;

CREATE TABLE IF NOT EXISTS dev_applications (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind           text NOT NULL CHECK (kind IN ('maker','business')),
  status         text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','pending','approved','rejected','cancelled')),
  full_name      text NOT NULL,
  birth_date     date NOT NULL,
  org_name       text,
  tax_code       text,
  website        text,
  purpose        text NOT NULL,
  doc_type       text NOT NULL CHECK (doc_type IN ('cccd','driver_license','passport')),
  consent_at     timestamptz NOT NULL,
  consent_ver    text NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  submitted_at   timestamptz,
  decided_at     timestamptz,
  decided_by     uuid REFERENCES users(id) ON DELETE SET NULL,
  reject_reason  text,
  docs_purged_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS dev_app_one_open ON dev_applications (user_id) WHERE status IN ('draft','pending');
CREATE INDEX IF NOT EXISTS dev_app_status_idx ON dev_applications (status, submitted_at);

-- Ảnh giấy tờ chỉ lưu ở dạng mã hoá AES-256-GCM (iv|tag|dữ liệu), xoá ngay khi có quyết định.
CREATE TABLE IF NOT EXISTS dev_documents (
  application_id uuid NOT NULL REFERENCES dev_applications(id) ON DELETE CASCADE,
  side           text NOT NULL CHECK (side IN ('front','back')),
  size           int  NOT NULL,
  enc            bytea NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (application_id, side)
);
CREATE TABLE IF NOT EXISTS dev_access_log (
  id             bigserial PRIMARY KEY,
  application_id uuid NOT NULL,
  admin_id       uuid,
  action         text NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS api_keys (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name         text NOT NULL,
  prefix       text NOT NULL,
  key_hash     text NOT NULL UNIQUE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  revoked_at   timestamptz
);
CREATE INDEX IF NOT EXISTS api_keys_user_idx ON api_keys (user_id);
