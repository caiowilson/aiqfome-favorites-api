CREATE TABLE IF NOT EXISTS clients (
  id UUID PRIMARY KEY,
  owner_id TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  deleted_at TIMESTAMPTZ NULL
);

CREATE TABLE IF NOT EXISTS favorites (
  id UUID PRIMARY KEY,
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL,
  product_title TEXT NOT NULL,
  product_image TEXT NOT NULL,
  product_price NUMERIC(10,2) NOT NULL,
  product_rating JSONB NULL,
  created_at TIMESTAMPTZ NOT NULL,
  UNIQUE (client_id, product_id)
);
