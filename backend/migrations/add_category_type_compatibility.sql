ALTER TABLE categories MODIFY COLUMN type ENUM(
  'product',
  'rental_property',
  'rental_vehicle',
  'service',
  'auction',
  'products',
  'properties',
  'vehicles',
  'services'
) NOT NULL;

CREATE TABLE IF NOT EXISTS promo_codes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(30) NOT NULL UNIQUE,
  discount_coins INT NOT NULL,
  max_uses INT DEFAULT 100,
  uses INT DEFAULT 0,
  expires_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
