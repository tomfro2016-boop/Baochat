-- Đợt 14: lặp hằng ngày/tuần, ghi chú đồ vật, chế độ Học bài
ALTER TABLE life_items DROP CONSTRAINT IF EXISTS life_items_kind_check;
ALTER TABLE life_items ADD CONSTRAINT life_items_kind_check CHECK (kind IN ('event','birthday','commitment','due','person','note'));
ALTER TABLE life_items DROP CONSTRAINT IF EXISTS life_items_repeat_check;
ALTER TABLE life_items ADD CONSTRAINT life_items_repeat_check CHECK (repeat IN ('none','yearly','monthly','daily','weekly'));
ALTER TABLE life_items ADD COLUMN IF NOT EXISTS weekdays smallint[];

CREATE TABLE IF NOT EXISTS study_mode (
  user_id  uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  enabled  boolean NOT NULL DEFAULT false,
  pin_hash text NOT NULL
);
