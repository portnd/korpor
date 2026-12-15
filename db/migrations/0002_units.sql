-- Units: short lessons that are passed on new questions and return on later days.
ALTER TABLE study_sessions DROP CONSTRAINT study_sessions_kind_check;
ALTER TABLE study_sessions
  ADD COLUMN unit text,
  ADD CONSTRAINT study_sessions_kind_check CHECK (kind IN ('diagnostic', 'practice', 'review', 'mock', 'unit')),
  ADD CONSTRAINT study_sessions_unit_check CHECK ((kind = 'unit') = (unit IS NOT NULL));
-- One open gate per unit and learner, so a second tab does not spend new questions.
CREATE UNIQUE INDEX study_sessions_open_unit_idx ON study_sessions (user_id, unit) WHERE kind = 'unit' AND finished_at IS NULL;

CREATE TABLE unit_progress (
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  unit text NOT NULL,
  step integer NOT NULL DEFAULT 0 CHECK (step >= 0),
  tries integer NOT NULL DEFAULT 0 CHECK (tries >= 0),
  stage smallint NOT NULL DEFAULT 0 CHECK (stage BETWEEN 0 AND 3),
  due_at timestamptz,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (user_id, unit)
);
