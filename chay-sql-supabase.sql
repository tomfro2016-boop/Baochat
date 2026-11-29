-- Sổ tay cuộc sống: lịch, sinh nhật, cam kết, hóa đơn định kỳ, chi tiêu
CREATE TABLE IF NOT EXISTS life_items (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind        text NOT NULL DEFAULT 'event' CHECK (kind IN ('event','birthday','commitment','due','person')),
  title       text NOT NULL,
  note        text NOT NULL DEFAULT '',
  due_date    date NOT NULL,
  due_time    text,
  repeat      text NOT NULL DEFAULT 'none' CHECK (repeat IN ('none','yearly','monthly')),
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
