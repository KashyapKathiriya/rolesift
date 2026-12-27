-- 60 was above what most junior profiles can score, so alerts never arrived.
ALTER TABLE profiles ALTER COLUMN min_score SET DEFAULT 45;
