-- Commission tier structure for broker/seller commission calculation.
-- Rent: 0 to 100,000 -> 10%, 100,000 to 300,000 -> 7%, 300,000 to 600,000 -> 6%,
--       600,000 to 1,000,000 -> 5%, 1,000,000 to 5,000,000 -> 4%, 5,000,000+ -> 3%
-- Sales: 0 to 300,000 -> 5%, 300,000 to 1,000,000 -> 4%, 1,000,000 to 3,000,000 -> 3%,
--        3,000,000 to 5,000,000 -> 3% (provisional), 5,000,000 to 10,000,000 -> 2.5%,
--        10,000,000+ -> 2%
CREATE TABLE IF NOT EXISTS commission_tiers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  deal_type ENUM('rent', 'sale') NOT NULL,
  min_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  max_amount DECIMAL(15,2) NULL,
  rate_percent DECIMAL(5,2) NOT NULL,
  effective_from TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  active BOOLEAN DEFAULT TRUE,
  version INT NOT NULL DEFAULT 1,
  INDEX idx_commission_tiers_type (deal_type),
  INDEX idx_commission_tiers_type_amount (deal_type, min_amount, max_amount)
) ENGINE=InnoDB;

-- Seed default commission tiers
INSERT INTO commission_tiers (deal_type, min_amount, max_amount, rate_percent, effective_from, active, version) VALUES
  ('rent', 0, 100000, 10.00, CURRENT_TIMESTAMP, TRUE, 1),
  ('rent', 100000, 300000, 7.00, CURRENT_TIMESTAMP, TRUE, 1),
  ('rent', 300000, 600000, 6.00, CURRENT_TIMESTAMP, TRUE, 1),
  ('rent', 600000, 1000000, 5.00, CURRENT_TIMESTAMP, TRUE, 1),
  ('rent', 1000000, 5000000, 4.00, CURRENT_TIMESTAMP, TRUE, 1),
  ('rent', 5000000, NULL, 3.00, CURRENT_TIMESTAMP, TRUE, 1),
  ('sale', 0, 300000, 5.00, CURRENT_TIMESTAMP, TRUE, 1),
  ('sale', 300000, 1000000, 4.00, CURRENT_TIMESTAMP, TRUE, 1),
  ('sale', 1000000, 3000000, 3.00, CURRENT_TIMESTAMP, TRUE, 1),
  ('sale', 3000000, 5000000, 3.00, CURRENT_TIMESTAMP, TRUE, 1),
  ('sale', 5000000, 10000000, 2.50, CURRENT_TIMESTAMP, TRUE, 1),
  ('sale', 10000000, NULL, 2.00, CURRENT_TIMESTAMP, TRUE, 1);

-- @DOWN
DROP TABLE IF EXISTS commission_tiers;
-- @END_DOWN
