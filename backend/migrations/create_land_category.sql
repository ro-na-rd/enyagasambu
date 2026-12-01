-- Add Land category under Property category
INSERT INTO categories (name, slug, type) VALUES ('Land', 'land', 'rental_property') ON DUPLICATE KEY UPDATE name = VALUES(name), slug = VALUES(slug), type = VALUES(type);

-- @DOWN
DELETE FROM categories WHERE slug = 'land';
-- @END_DOWN
