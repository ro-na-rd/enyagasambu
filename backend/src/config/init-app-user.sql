-- Restrict the application account created by the MariaDB image to the
-- privileges required by the running API. Schema changes run separately with
-- the root migration account before the application starts.

REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'nmo_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON nmo_db.* TO 'nmo_app'@'%';
FLUSH PRIVILEGES;
