-- Commission records for marketplace listing sales.
-- Tracks commission per listing based on deal_type, amount, rate tier, and payment status.
CREATE TABLE IF NOT EXISTS commissions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  listing_id INT NOT NULL,
  deal_type ENUM('rent', 'sale') NOT NULL,
  deal_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  rate_percent DECIMAL(5,2) NOT NULL,
  commission_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  tier_version INT NOT NULL DEFAULT 1,
  status ENUM('pending', 'confirmed', 'paid') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_commissions_listing (listing_id),
  INDEX idx_commissions_status (status),
  INDEX idx_commissions_type (deal_type),
  FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- @DOWN
DROP TABLE IF EXISTS commissions;
-- @END_DOWN
