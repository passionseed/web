-- A mentor's nickname (ชื่อเล่น), shown to student teams before the full name.
-- Optional: NULL or empty means the card shows the full name only.
ALTER TABLE public.mentor_profiles ADD COLUMN IF NOT EXISTS nickname text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'mentor_profiles_nickname_length') THEN
    ALTER TABLE public.mentor_profiles
      ADD CONSTRAINT mentor_profiles_nickname_length CHECK (nickname IS NULL OR char_length(nickname) <= 40);
  END IF;
END $$;
