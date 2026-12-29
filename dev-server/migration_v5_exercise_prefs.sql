-- Migration v5: Benutzer-spezifische Übungs-Präferenzen (eigene Übungen, ausgeblendete Übungen, Schnellwahl-Limit)
CREATE TABLE IF NOT EXISTS user_exercise_prefs (
  user_id INT(11) NOT NULL PRIMARY KEY,
  prefs_json LONGTEXT NOT NULL,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_exercise_prefs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
