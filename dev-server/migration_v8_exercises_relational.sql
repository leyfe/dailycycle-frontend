-- ============================================================================
-- Migration v8: Relationaler Übungs-Katalog & Trainings-Details (MariaDB 11.8)
-- Ermöglicht direkte Nachvollziehbarkeit in der DB:
--   1) `exercises`: Alle Standard- & eigenen Übungen
--   2) `session_exercises`: Jeder Satz pro Übung & Training (Datum, Wdh, Gewicht, Volumen)
--   3) `v_training_log`: Lesbare Gesamtansicht für phpMyAdmin / SQL-Abfragen
-- ============================================================================

-- 1. Übungs-Katalog (user_id = 0 -> globale Standard-Übung, user_id > 0 -> eigene Übung)
CREATE TABLE IF NOT EXISTS `exercises` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `user_id` INT(11) NOT NULL DEFAULT 0,
  `name` VARCHAR(150) NOT NULL,
  `discipline` VARCHAR(30) NOT NULL DEFAULT 'gym',
  `category` VARCHAR(100) DEFAULT NULL,
  `is_custom` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_ex_user_disc_name` (`user_id`, `discipline`, `name`),
  KEY `idx_ex_disc` (`discipline`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 2. Relationale Satz- & Übungs-Logs je Trainingseinheit
CREATE TABLE IF NOT EXISTS `session_exercises` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `session_id` INT(11) NOT NULL,
  `user_id` INT(11) NOT NULL,
  `date` DATE NOT NULL,
  `discipline` VARCHAR(30) NOT NULL DEFAULT 'gym',
  `focus` VARCHAR(100) DEFAULT NULL,
  `exercise_id` INT(11) DEFAULT NULL,
  `exercise_name` VARCHAR(150) NOT NULL,
  `exercise_order` SMALLINT(6) NOT NULL DEFAULT 1,
  `set_number` SMALLINT(6) NOT NULL DEFAULT 1,
  `reps` INT(11) DEFAULT NULL,
  `weight_kg` DECIMAL(7,2) DEFAULT NULL,
  `volume_kg` DECIMAL(10,2) DEFAULT NULL,
  `duration_sec` INT(11) DEFAULT NULL,
  `notes` VARCHAR(255) DEFAULT NULL,
  `created_at` TIMESTAMP NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_se_session` (`session_id`),
  KEY `idx_se_user_date` (`user_id`, `date`),
  KEY `idx_se_exercise` (`exercise_name`),
  CONSTRAINT `fk_se_session` FOREIGN KEY (`session_id`) REFERENCES `habit_sessions` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_se_exercise` FOREIGN KEY (`exercise_id`) REFERENCES `exercises` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 3. Standard-Übungen (Gym & Freies Training) einfügen
INSERT IGNORE INTO `exercises` (`user_id`, `name`, `discipline`, `category`, `is_custom`) VALUES
  -- Gym: Brust & Rücken / Push / Pull
  (0, 'Bankdrücken', 'gym', 'Brust & Rücken', 0),
  (0, 'Schrägbankdrücken', 'gym', 'Brust & Rücken', 0),
  (0, 'Brustpresse (Decline)', 'gym', 'Brust & Rücken', 0),
  (0, 'Kurzhantel-Drücken', 'gym', 'Brust', 0),
  (0, 'Butterfly', 'gym', 'Brust & Rücken', 0),
  (0, 'Dips', 'gym', 'Push / Arme', 0),
  (0, 'Klimmzüge', 'gym', 'Brust & Rücken', 0),
  (0, 'Latzug', 'gym', 'Brust & Rücken', 0),
  (0, 'Latzugmaschine', 'gym', 'Brust & Rücken', 0),
  (0, 'Langhantel-Rudern', 'gym', 'Brust & Rücken', 0),
  (0, 'Kabelrudern', 'gym', 'Brust & Rücken', 0),
  (0, 'Rudermaschine', 'gym', 'Brust & Rücken', 0),
  (0, 'Oberer Rücken Maschine', 'gym', 'Brust & Rücken', 0),
  (0, 'Kreuzheben', 'gym', 'Rücken', 0),
  (0, 'Face Pulls', 'gym', 'Pull', 0),

  -- Gym: Schultern & Arme
  (0, 'Schulterdrücken', 'gym', 'Schultern & Arme', 0),
  (0, 'Schulterdrücken Maschine', 'gym', 'Schultern & Arme', 0),
  (0, 'Arnold Press', 'gym', 'Schultern', 0),
  (0, 'Seitheben', 'gym', 'Schultern & Arme', 0),
  (0, 'Seitheben Kabelzug', 'gym', 'Schultern & Arme', 0),
  (0, 'Frontheben', 'gym', 'Schultern', 0),
  (0, 'Reverse Flys', 'gym', 'Schultern & Arme', 0),
  (0, 'Bizeps-Curls', 'gym', 'Schultern & Arme', 0),
  (0, 'Bizeps Langhantel', 'gym', 'Schultern & Arme', 0),
  (0, 'Langhantel-Curls', 'gym', 'Arme', 0),
  (0, 'Bizeps Kabelzug', 'gym', 'Schultern & Arme', 0),
  (0, 'Hammer-Curls', 'gym', 'Schultern & Arme', 0),
  (0, 'Preacher Curls', 'gym', 'Arme', 0),
  (0, 'French Press', 'gym', 'Schultern & Arme', 0),
  (0, 'Trizepsdrücken Kabel', 'gym', 'Schultern & Arme', 0),

  -- Gym: Beine & Core
  (0, 'Kniebeugen', 'gym', 'Beine', 0),
  (0, 'Beinpresse', 'gym', 'Beine', 0),
  (0, 'Rumänisches Kreuzheben', 'gym', 'Beine', 0),
  (0, 'Beinstrecker', 'gym', 'Beine', 0),
  (0, 'Beinbeuger sitzend', 'gym', 'Beine', 0),
  (0, 'Beinbeuger liegend', 'gym', 'Beine', 0),
  (0, 'Abduktoren Maschine', 'gym', 'Beine', 0),
  (0, 'Adduktoren Maschine', 'gym', 'Beine', 0),
  (0, 'Wadenheben sitzend', 'gym', 'Beine', 0),
  (0, 'Wadenheben liegend', 'gym', 'Beine', 0),
  (0, 'Ausfallschritte', 'gym', 'Beine', 0),
  (0, 'Bauchpresse', 'gym', 'Unterkörper', 0),
  (0, 'Plank', 'gym', 'Core & Bauch', 0),
  (0, 'Beinheben hängend', 'gym', 'Core & Bauch', 0),
  (0, 'Crunches Kabel', 'gym', 'Core & Bauch', 0),
  (0, 'Russian Twist', 'gym', 'Core & Bauch', 0),
  (0, 'Ab-Wheel', 'gym', 'Core & Bauch', 0),

  -- Freies Training
  (0, 'Liegestütze', 'free', 'Freies Training', 0),
  (0, 'Navy Seal Liegestütze', 'free', 'Freies Training', 0),
  (0, 'Klimmzüge', 'free', 'Freies Training', 0),
  (0, 'Dips', 'free', 'Freies Training', 0),
  (0, 'Kniebeugen', 'free', 'Freies Training', 0),
  (0, 'Burpees', 'free', 'Freies Training', 0),
  (0, 'Sit-Ups', 'free', 'Freies Training', 0),
  (0, 'Plank', 'free', 'Freies Training', 0),
  (0, 'Box Jumps', 'free', 'Freies Training', 0),
  (0, 'Kettlebell Swings', 'free', 'Freies Training', 0);

-- 4. Lesbare SQL-View für direkte Auswertung in phpMyAdmin
CREATE OR REPLACE VIEW `v_training_log` AS
SELECT
  se.date AS datum,
  se.user_id,
  hs.habit_name AS training,
  se.discipline AS disziplin,
  se.focus AS fokus,
  se.exercise_name AS uebung,
  se.set_number AS satz,
  se.reps AS wdh,
  se.weight_kg AS gewicht_kg,
  se.volume_kg AS volumen_kg,
  hs.intensity AS rpe,
  hs.duration AS dauer_min,
  se.session_id
FROM `session_exercises` se
JOIN `habit_sessions` hs ON hs.id = se.session_id
ORDER BY se.date DESC, se.session_id DESC, se.exercise_order ASC, se.set_number ASC;
