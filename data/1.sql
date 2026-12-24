CREATE TABLE players (
  person TEXT PRIMARY KEY,
  best INTEGER NOT NULL DEFAULT 0,
  runs INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 0,
  nameless INTEGER NOT NULL DEFAULT 0,
  screen TEXT NOT NULL DEFAULT ''
);
CREATE TABLE tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket TEXT NOT NULL UNIQUE,
  person TEXT NOT NULL,
  seed INTEGER NOT NULL,
  day TEXT NOT NULL DEFAULT ''
);
CREATE INDEX tickets_person ON tickets (person, id);
CREATE TABLE results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket TEXT NOT NULL UNIQUE,
  person TEXT NOT NULL,
  score INTEGER NOT NULL
);
CREATE INDEX results_person ON results (person, id);
CREATE TABLE weeks (
  week TEXT NOT NULL,
  person TEXT NOT NULL,
  score INTEGER NOT NULL,
  PRIMARY KEY (week, person)
);
CREATE INDEX weeks_score ON weeks (week, score);
CREATE TABLE together (
  week TEXT PRIMARY KEY,
  total INTEGER NOT NULL
);
CREATE TABLE days (
  day TEXT PRIMARY KEY,
  seed INTEGER NOT NULL
);
CREATE TABLE day_scores (
  day TEXT NOT NULL,
  person TEXT NOT NULL,
  score INTEGER NOT NULL,
  PRIMARY KEY (day, person)
);
CREATE INDEX day_scores_score ON day_scores (day, score);
CREATE TABLE going (
  person TEXT PRIMARY KEY,
  ticket TEXT NOT NULL,
  level INTEGER NOT NULL,
  ticks INTEGER NOT NULL,
  turns TEXT NOT NULL
);
