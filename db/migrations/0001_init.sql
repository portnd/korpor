CREATE TABLE users (
  id uuid PRIMARY KEY,
  email text NOT NULL CHECK (email = lower(email) AND length(email) <= 254),
  password_hash text NOT NULL,
  display_name text NOT NULL CHECK (length(display_name) BETWEEN 1 AND 60),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT users_email_key UNIQUE (email)
);

CREATE TABLE auth_sessions (
  token_hash bytea PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auth_sessions_user_idx ON auth_sessions (user_id);

CREATE TABLE auth_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  bucket text NOT NULL,
  attempted_at timestamptz NOT NULL
);
CREATE INDEX auth_attempts_bucket_idx ON auth_attempts (bucket, attempted_at);

CREATE TABLE profiles (
  user_id uuid PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  education text NOT NULL CHECK (education IN ('below-bachelor', 'bachelor', 'master')),
  exam_round text NOT NULL,
  exam_date date,
  minutes_per_day integer NOT NULL CHECK (minutes_per_day BETWEEN 10 AND 240),
  diagnosed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE learner_states (
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  subject text NOT NULL CHECK (subject IN ('analytical', 'english', 'civics')),
  state jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, subject)
);

CREATE TABLE study_sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('diagnostic', 'practice', 'review', 'mock')),
  title text NOT NULL,
  education text NOT NULL,
  started_at timestamptz NOT NULL,
  deadline_at timestamptz,
  finished_at timestamptz,
  result jsonb,
  CHECK ((kind = 'mock') = (deadline_at IS NOT NULL))
);
CREATE INDEX study_sessions_user_idx ON study_sessions (user_id, started_at DESC);
-- One unfinished mock per learner: a second tab joins the same paper instead of starting another.
CREATE UNIQUE INDEX study_sessions_open_mock_idx ON study_sessions (user_id) WHERE kind = 'mock' AND finished_at IS NULL;

CREATE TABLE session_items (
  session_id uuid NOT NULL REFERENCES study_sessions (id) ON DELETE CASCADE,
  position integer NOT NULL CHECK (position >= 0),
  ref text NOT NULL,
  skill text NOT NULL,
  pattern text NOT NULL,
  difficulty real NOT NULL,
  -- The question exactly as shown, so later content changes never alter past results.
  item jsonb NOT NULL,
  choice smallint CHECK (choice BETWEEN 0 AND 3),
  guessed boolean NOT NULL DEFAULT false,
  flagged boolean NOT NULL DEFAULT false,
  correct boolean,
  seconds real NOT NULL DEFAULT 0 CHECK (seconds >= 0),
  answered_at timestamptz,
  PRIMARY KEY (session_id, position)
);
CREATE INDEX session_items_ref_idx ON session_items (ref);

CREATE TABLE memory_cards (
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  ref text NOT NULL,
  skill text NOT NULL,
  due_at timestamptz NOT NULL,
  card jsonb NOT NULL,
  PRIMARY KEY (user_id, ref)
);
CREATE INDEX memory_cards_due_idx ON memory_cards (user_id, due_at);

CREATE TABLE lessons_read (
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  skill text NOT NULL,
  read_at timestamptz NOT NULL,
  PRIMARY KEY (user_id, skill)
);

CREATE TABLE daily_plans (
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  plan_date date NOT NULL,
  steps jsonb NOT NULL,
  PRIMARY KEY (user_id, plan_date)
);

CREATE TABLE item_reports (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  ref text NOT NULL,
  reason text NOT NULL CHECK (reason IN ('wrong-key', 'two-answers', 'unclear', 'typo', 'other')),
  note text NOT NULL DEFAULT '' CHECK (length(note) <= 1000),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'confirmed', 'rejected')),
  created_at timestamptz NOT NULL
);
CREATE INDEX item_reports_status_idx ON item_reports (status, created_at);
CREATE INDEX item_reports_user_idx ON item_reports (user_id);

CREATE TABLE exam_outcomes (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  exam_round text NOT NULL,
  passed_analytical boolean NOT NULL,
  passed_english boolean NOT NULL,
  passed_civics boolean NOT NULL,
  predicted_pass real NOT NULL CHECK (predicted_pass BETWEEN 0 AND 1),
  reported_at timestamptz NOT NULL,
  UNIQUE (user_id, exam_round)
);
