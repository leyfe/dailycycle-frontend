-- ============================================================================
-- DailyCycle Training: Migration v2 (Körpergewicht & Geplante Testwochen)
-- Kompatibel mit MariaDB 11.8 (Strato phpMyAdmin)
-- ============================================================================

USE `dbs14849282`;

START TRANSACTION;

-- 1. Körpergewicht-Tracking (1 Eintrag pro User & Tag)
CREATE TABLE IF NOT EXISTS `body_weights` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `date` date NOT NULL,
  `weight` decimal(5,2) NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_bw_user_date` (`user_id`, `date`),
  CONSTRAINT `fk_bw_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 2. Geplante Testwochen (Montags-Datum der jeweiligen Kalenderwoche)
CREATE TABLE IF NOT EXISTS `planned_test_weeks` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `monday_date` date NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_tw_user_monday` (`user_id`, `monday_date`),
  CONSTRAINT `fk_tw_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

COMMIT;
