-- ============================================================================
-- DailyCycle Training: Migration v3 (Multi-Device Login Tokens)
-- Kompatibel mit MariaDB 11.8 (Strato phpMyAdmin)
-- ============================================================================

USE `dbs14849282`;

START TRANSACTION;

-- 1. Eigene Token-Tabelle für beliebig viele gleichzeitig eingeloggte Geräte
CREATE TABLE IF NOT EXISTS `user_tokens` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `token` varchar(255) NOT NULL,
  `device_label` varchar(120) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `last_used_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_user_token` (`token`),
  KEY `idx_tokens_user` (`user_id`),
  CONSTRAINT `fk_tokens_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 2. Bestehende Tokens aus users.token übernehmen, damit aktuelle Logins aktiv bleiben
INSERT IGNORE INTO `user_tokens` (`user_id`, `token`, `device_label`)
SELECT `id`, `token`, 'Legacy'
FROM `users`
WHERE `token` IS NOT NULL AND `token` <> '';

COMMIT;
