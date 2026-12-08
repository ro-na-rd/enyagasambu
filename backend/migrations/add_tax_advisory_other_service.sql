-- Persist two intake fields that were captured by the public form but never stored:
--   other_service      - free-text description when "Other" is selected
--   accuracy_confirmed - the accuracy declaration checkbox
-- MySQL 8.4 has no ADD COLUMN IF NOT EXISTS, so add each missing column via dynamic SQL.

SET @db = DATABASE();

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'advisory_requests' AND COLUMN_NAME = 'other_service');
SET @s := IF(@col = 0, 'ALTER TABLE advisory_requests ADD COLUMN other_service VARCHAR(200) DEFAULT NULL AFTER tax_period', 'SELECT 1');
PREPARE stmt FROM @s; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'advisory_requests' AND COLUMN_NAME = 'accuracy_confirmed');
SET @s := IF(@col = 0, 'ALTER TABLE advisory_requests ADD COLUMN accuracy_confirmed BOOLEAN NOT NULL DEFAULT FALSE AFTER consent_process', 'SELECT 1');
PREPARE stmt FROM @s; EXECUTE stmt; DEALLOCATE PREPARE stmt;
