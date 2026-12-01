ALTER TABLE users
  ADD COLUMN display_name VARCHAR(80);

UPDATE users
SET display_name = LEFT(SPLIT_PART(email, '@', 1), 80)
WHERE display_name IS NULL;

ALTER TABLE users
  ALTER COLUMN display_name SET NOT NULL;

ALTER TABLE users
  ADD CONSTRAINT users_display_name_nonempty
  CHECK (length(trim(display_name)) BETWEEN 1 AND 80);
