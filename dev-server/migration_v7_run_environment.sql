-- Migration v7: Lauf-Umgebung (outdoor / treadmill) in habit_sessions speichern
ALTER TABLE habit_sessions
  ADD COLUMN IF NOT EXISTS environment VARCHAR(20) DEFAULT NULL AFTER focus;
