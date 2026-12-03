-- Advisor notes: internal notes recorded by tax advisory specialists on a request.
CREATE TABLE IF NOT EXISTS advisor_notes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  request_id INT NOT NULL,
  author_id INT NOT NULL,
  author_name VARCHAR(150) NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_advisor_notes_request (request_id),
  INDEX idx_advisor_notes_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- @DOWN
DROP TABLE IF EXISTS advisor_notes;
-- @END_DOWN
