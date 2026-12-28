-- dev-server/schema.sql
-- SQLite Dev-Schema (1:1 auf MySQL übertragbar: AUTOINCREMENT -> AUTO_INCREMENT, TEXT -> VARCHAR/TEXT)

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  token TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS groups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  color TEXT DEFAULT 'emerald',
  sort_order INTEGER DEFAULT 0,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS habits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  group_id INTEGER,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  discipline TEXT DEFAULT 'gym',
  frequency TEXT DEFAULT 'pro_woche',
  times_per_day INTEGER DEFAULT 1,
  times_per_week INTEGER DEFAULT 3,
  times_per_month INTEGER DEFAULT 1,
  times_per_year INTEGER DEFAULT 1,
  linked_ids TEXT DEFAULT '[]',
  icon TEXT DEFAULT 'Dumbbell',
  type TEXT DEFAULT 'good',
  start_date TEXT DEFAULT '',
  end_date TEXT DEFAULT '',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS habit_progress (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  habit_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  count INTEGER DEFAULT 0,
  UNIQUE(user_id, habit_id, date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS habit_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  habit_id INTEGER,
  discipline TEXT DEFAULT 'gym',
  habit_name TEXT DEFAULT '',
  intensity INTEGER DEFAULT 7,
  duration INTEGER DEFAULT 0,
  distance REAL,
  focus TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  exercises TEXT DEFAULT '[]',
  started_at INTEGER,
  ended_at INTEGER,
  date TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS gym_split_schedule (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  start_date TEXT NOT NULL,
  split_key TEXT DEFAULT 'ppl',
  days_per_week INTEGER DEFAULT 4,
  UNIQUE(user_id, start_date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS training_test_days (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  split_day TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  results TEXT DEFAULT '[]',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
