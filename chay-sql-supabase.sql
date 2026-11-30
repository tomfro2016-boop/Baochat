-- Đợt 15: chế độ Khách + phòng chat AI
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
