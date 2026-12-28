-- ============================================================================
-- DailyCycle Training: MariaDB / MySQL Migration & Daten-Import (dbs14849282)
-- Kompatibel mit MariaDB 11.8 (Strato phpMyAdmin)
-- ============================================================================

USE `dbs14849282`;

START TRANSACTION;

-- 1. habit_sessions erweitern (für freie Trainings, Splits, Übungen & Zeiten)
ALTER TABLE `habit_sessions`
  MODIFY COLUMN `habit_id` int(11) NULL,
  ADD COLUMN IF NOT EXISTS `discipline` varchar(30) NOT NULL DEFAULT 'gym' AFTER `habit_id`,
  ADD COLUMN IF NOT EXISTS `habit_name` varchar(150) DEFAULT NULL AFTER `discipline`,
  ADD COLUMN IF NOT EXISTS `focus` varchar(100) DEFAULT NULL AFTER `habit_name`,
  ADD COLUMN IF NOT EXISTS `distance` decimal(8,2) DEFAULT NULL AFTER `duration`,
  ADD COLUMN IF NOT EXISTS `notes` text DEFAULT NULL AFTER `distance`,
  ADD COLUMN IF NOT EXISTS `exercises` longtext DEFAULT NULL AFTER `notes`,
  ADD COLUMN IF NOT EXISTS `started_at` bigint(20) DEFAULT NULL AFTER `exercises`,
  ADD COLUMN IF NOT EXISTS `ended_at` bigint(20) DEFAULT NULL AFTER `started_at`;

-- Index für schnelle Abfragen nach User & Datum
CREATE INDEX IF NOT EXISTS `idx_sessions_user_date` ON `habit_sessions` (`user_id`, `date`);

-- 2. Neue Tabelle: Geplante Gym-Split-Wechsel (Kalender)
CREATE TABLE IF NOT EXISTS `gym_split_schedule` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `start_date` date NOT NULL,
  `split_key` varchar(30) NOT NULL DEFAULT 'arnold',
  `days_per_week` tinyint(4) NOT NULL DEFAULT 4,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_user_start` (`user_id`, `start_date`),
  CONSTRAINT `fk_split_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 3. Neue Tabelle: Monatliche Testtage (Gewichte / Bestleistungen)
CREATE TABLE IF NOT EXISTS `training_test_days` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `date` date NOT NULL,
  `split_day` varchar(100) DEFAULT '',
  `notes` text DEFAULT NULL,
  `results` longtext NOT NULL, -- JSON-Array: [{"name":"Bankdrücken","weight":85,"reps":8}]
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_test_user_date` (`user_id`, `date`),
  CONSTRAINT `fk_test_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 4. Bestehende habit_sessions (IDs 17, 18, 19 = Joggen) anreichern
UPDATE `habit_sessions`
SET
  `discipline` = 'running',
  `habit_name` = 'Laufen',
  `focus` = 'Laufen'
WHERE `habit_id` = 113;

-- 5. Historische Trainings aus habit_completions in habit_sessions übernehmen
-- (Lesen=93, No sm*ke=126, No a*k=127, Learn=138 werden bewusst ignoriert)
INSERT INTO `habit_sessions`
  (`user_id`, `habit_id`, `discipline`, `habit_name`, `focus`, `intensity`, `duration`, `exercises`, `date`, `completion_id`)
SELECT
  hc.user_id,
  hc.habit_id,
  CASE hc.habit_id
    WHEN 95 THEN 'gym'
    WHEN 96 THEN 'gym'
    WHEN 97 THEN 'gym'
    WHEN 141 THEN 'free'
    WHEN 111 THEN 'stretching'
    WHEN 113 THEN 'running'
    WHEN 114 THEN 'swimming'
    WHEN 124 THEN 'free'
    WHEN 125 THEN 'free'
    WHEN 139 THEN 'free'
    ELSE 'gym'
  END AS discipline,
  CASE hc.habit_id
    WHEN 95 THEN 'Gym · Schultern & Arme'
    WHEN 96 THEN 'Gym · Brust & Rücken'
    WHEN 97 THEN 'Gym · Beine'
    WHEN 141 THEN 'Oberkörper'
    WHEN 111 THEN 'Dehnen'
    WHEN 113 THEN 'Laufen'
    WHEN 114 THEN 'Schwimmen'
    WHEN 124 THEN '100 Liegestütze'
    WHEN 125 THEN '100 Sit-Ups'
    WHEN 139 THEN 'Klimmzüge'
  END AS habit_name,
  CASE hc.habit_id
    WHEN 95 THEN 'Schultern & Arme'
    WHEN 96 THEN 'Brust & Rücken'
    WHEN 97 THEN 'Beine'
    WHEN 141 THEN 'Oberkörper'
    WHEN 111 THEN 'Ganzkörper'
    WHEN 113 THEN 'Laufen'
    WHEN 114 THEN 'Ausdauer'
    WHEN 124 THEN 'Challenge'
    WHEN 125 THEN 'Challenge'
    WHEN 139 THEN 'Bodyweight'
  END AS focus,
  NULL AS intensity,
  NULL AS duration,
  CASE hc.habit_id
    WHEN 124 THEN CONCAT('[{"name":"Liegestütze","sets":1,"reps":', (100 * hc.count), ',"weight":null,"setList":[{"reps":', (100 * hc.count), ',"weight":null}]}]')
    WHEN 125 THEN CONCAT('[{"name":"Sit-Ups","sets":1,"reps":', (100 * hc.count), ',"weight":null,"setList":[{"reps":', (100 * hc.count), ',"weight":null}]}]')
    WHEN 139 THEN CONCAT('[{"name":"Klimmzüge","sets":1,"reps":', (10 * hc.count), ',"weight":null,"setList":[{"reps":', (10 * hc.count), ',"weight":null}]}]')
    ELSE '[]'
  END AS exercises,
  hc.date,
  hc.id AS completion_id
FROM `habit_completions` hc
WHERE hc.user_id = 1
  AND hc.habit_id IN (95, 96, 97, 141, 111, 113, 114, 124, 125, 139)
  AND NOT EXISTS (
    SELECT 1 FROM `habit_sessions` hs
    WHERE hs.user_id = hc.user_id
      AND hs.habit_id = hc.habit_id
      AND hs.date = hc.date
  );

-- 6. Start-Split für User 1 auf Arnold Split setzen (passend zu 95/96/97)
INSERT INTO `gym_split_schedule` (`user_id`, `start_date`, `split_key`, `days_per_week`)
VALUES (1, '2025-10-25', 'arnold', 3)
ON DUPLICATE KEY UPDATE `split_key` = VALUES(`split_key`);

COMMIT;
