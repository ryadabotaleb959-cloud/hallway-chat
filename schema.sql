CREATE TABLE IF NOT EXISTS rooms (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, description TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE, token TEXT NOT NULL UNIQUE,
  room_id INTEGER REFERENCES rooms(id), last_seen INTEGER NOT NULL, typing_until INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY, room_id INTEGER NOT NULL REFERENCES rooms(id),
  user_id INTEGER, username TEXT, body TEXT NOT NULL, created_at INTEGER NOT NULL);
INSERT OR IGNORE INTO rooms VALUES
  (1,'General','Open conversation for everyone.'),
  (2,'Study','Homework help, exam prep, and study groups.'),
  (3,'Sports','Matches, scores, and friendly arguments.');
