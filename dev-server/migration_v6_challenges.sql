-- Migration v6: Benutzer-Challenges (Monats-/Wochen- und Tagesziele)
CREATE TABLE IF NOT EXISTS user_challenges (
  id INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT(11) NOT NULL,
  title VARCHAR(160) NOT NULL,
  mode VARCHAR(20) NOT NULL DEFAULT 'total',
  target_value DECIMAL(10,2) NOT NULL DEFAULT 100,
  unit VARCHAR(20) NOT NULL DEFAULT 'reps',
  period VARCHAR(20) NOT NULL DEFAULT 'month',
  exercise_name VARCHAR(120) DEFAULT NULL,
  discipline VARCHAR(40) DEFAULT NULL,
  start_date DATE DEFAULT NULL,
  end_date DATE DEFAULT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_challenges_user (user_id),
  CONSTRAINT fk_challenges_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
