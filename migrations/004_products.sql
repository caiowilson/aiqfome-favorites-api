CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  image TEXT NOT NULL,
  price NUMERIC(10,2) NOT NULL,
  category TEXT,
  rating JSONB
);

-- Optional indexes for filters
CREATE INDEX IF NOT EXISTS idx_products_title ON products (LOWER(title));
CREATE INDEX IF NOT EXISTS idx_products_category ON products (category);
