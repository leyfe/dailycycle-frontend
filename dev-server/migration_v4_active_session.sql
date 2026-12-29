-- ============================================================================
-- DailyCycle Training: Migration v4 (Cross-Device Active Session Sync)
-- Kompatibel mit MariaDB 11.8 (Strato phpMyAdmin)
-- ============================================================================

USE `dbs14849282`;

CREATE TABLE IF NOT EXISTS `active_sessions` (
  `user_id` int(11) NOT NULL,
  `session_json` longtext NOT NULL,
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`user_id`),
  CONSTRAINT `fk_active_session_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
