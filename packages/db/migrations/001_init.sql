CREATE TABLE companies (
  id            serial PRIMARY KEY,
  name          text NOT NULL,
  source        text NOT NULL CHECK (source IN ('greenhouse','lever','ashby')),
  board         text NOT NULL,
  active        boolean NOT NULL DEFAULT true,
  last_success_at timestamptz,
  last_error    text,
  UNIQUE (source, board)
);

CREATE TABLE jobs (
  id              bigserial PRIMARY KEY,
  company_id      int NOT NULL REFERENCES companies ON DELETE CASCADE,
  external_id     text NOT NULL,
  title           text NOT NULL,
  url             text NOT NULL,
  apply_url       text NOT NULL,
  location_raw    text NOT NULL,
  workplace       text NOT NULL,
  countries       text[] NOT NULL,
  regions         text[] NOT NULL,
  cities          text[] NOT NULL,
  department      text,
  employment_type text,
  salary_min      numeric,
  salary_max      numeric,
  salary_currency text,
  salary_interval text,
  description     text NOT NULL,
  skills          text[] NOT NULL,
  role            text NOT NULL,
  seniority       text NOT NULL,
  min_years       int,
  group_key       text NOT NULL,
  content_hash    text NOT NULL,
  posted_at       timestamptz,
  first_seen_at   timestamptz NOT NULL DEFAULT now(),
  last_seen_at    timestamptz NOT NULL DEFAULT now(),
  closed_at       timestamptz,
  search          tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', title), 'A') ||
    setweight(to_tsvector('english', coalesce(department, '') || ' ' || location_raw), 'B') ||
    setweight(to_tsvector('english', description), 'C')
  ) STORED,
  UNIQUE (company_id, external_id)
);
CREATE INDEX jobs_search_idx ON jobs USING gin (search);
CREATE INDEX jobs_open_idx ON jobs (posted_at DESC NULLS LAST) WHERE closed_at IS NULL;
CREATE INDEX jobs_group_idx ON jobs (group_key) WHERE closed_at IS NULL;

CREATE TABLE ingest_runs (
  id               bigserial PRIMARY KEY,
  started_at       timestamptz NOT NULL DEFAULT now(),
  finished_at      timestamptz,
  companies_ok     int NOT NULL DEFAULT 0,
  companies_failed int NOT NULL DEFAULT 0,
  added            int NOT NULL DEFAULT 0,
  updated          int NOT NULL DEFAULT 0,
  closed           int NOT NULL DEFAULT 0
);

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_user_idx ON sessions (user_id);

CREATE TABLE profiles (
  user_id          uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  skills           text[] NOT NULL DEFAULT '{}',
  roles            text[] NOT NULL DEFAULT '{}',
  countries        text[] NOT NULL DEFAULT '{}',
  cities           text[] NOT NULL DEFAULT '{}',
  remote           boolean NOT NULL DEFAULT true,
  years            numeric NOT NULL DEFAULT 0,
  exclude          text[] NOT NULL DEFAULT '{}',
  min_score        int NOT NULL DEFAULT 60,
  feed_token       text NOT NULL UNIQUE,
  telegram_chat_id text,
  telegram_link    text UNIQUE,
  matched_through  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE alerts (
  user_id    uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  group_key  text NOT NULL,
  job_id     bigint NOT NULL REFERENCES jobs ON DELETE CASCADE,
  score      int NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at    timestamptz,
  PRIMARY KEY (user_id, group_key)
);

CREATE TABLE applications (
  id         bigserial PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  job_id     bigint NOT NULL REFERENCES jobs ON DELETE CASCADE,
  status     text NOT NULL DEFAULT 'saved' CHECK (status IN ('saved','applied','interview','offer','rejected')),
  notes      text NOT NULL DEFAULT '',
  applied_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, job_id)
);
