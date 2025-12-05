SET TIMEZONE = 'Asia/Jakarta';

DROP TABLE IF EXISTS push_preferences CASCADE;
DROP TABLE IF EXISTS push_subscriptions CASCADE;
DROP TABLE IF EXISTS chat_messages CASCADE;
DROP TABLE IF EXISTS chat_room CASCADE;
DROP TABLE IF EXISTS auction_bids CASCADE;
DROP TABLE IF EXISTS auctions CASCADE;
DROP TABLE IF EXISTS "order" CASCADE;
DROP TABLE IF EXISTS category_item CASCADE;
DROP TABLE IF EXISTS category CASCADE;
DROP TABLE IF EXISTS cart_item CASCADE;
DROP TABLE IF EXISTS product CASCADE;
DROP TABLE IF EXISTS store CASCADE;
DROP TABLE IF EXISTS user_feature_access CASCADE;
DROP TABLE IF EXISTS users CASCADE;


CREATE TABLE IF NOT EXISTS users (
  user_id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role VARCHAR(10) NOT NULL DEFAULT 'BUYER' CHECK (role IN ('BUYER', 'SELLER', 'ADMIN')),
  name VARCHAR(255) NOT NULL,
  address VARCHAR(255) NOT NULL,
  balance INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  is_deleted BOOLEAN DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS store (
  store_id SERIAL PRIMARY KEY,
  user_id INT UNIQUE NOT NULL,
  store_name VARCHAR(255) UNIQUE NOT NULL,
  store_description TEXT,
  store_logo_path VARCHAR(255),
  balance INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  is_deleted BOOLEAN DEFAULT FALSE,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS product (
  product_id SERIAL PRIMARY KEY,
  store_id INT NOT NULL,
  product_name VARCHAR(255) NOT NULL,
  description TEXT,
  price INT NOT NULL,
  stock INT NOT NULL,
  main_image_path VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  is_deleted BOOLEAN DEFAULT FALSE,
  FOREIGN KEY (store_id) REFERENCES store(store_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS cart_item (
  cart_item_id SERIAL PRIMARY KEY,
  buyer_id INT NOT NULL,
  product_id INT NOT NULL,
  quantity INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  is_deleted BOOLEAN DEFAULT FALSE,
  FOREIGN KEY (buyer_id) REFERENCES users(user_id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES product(product_id) ON DELETE CASCADE,
  UNIQUE (buyer_id, product_id)
);

CREATE TABLE IF NOT EXISTS category (
  category_id SERIAL PRIMARY KEY,
  name VARCHAR(255) UNIQUE NOT NULL,
  is_deleted BOOLEAN DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS category_item (
  category_id INT NOT NULL,
  product_id INT NOT NULL,
  PRIMARY KEY (product_id, category_id),
  is_deleted BOOLEAN DEFAULT FALSE,
  FOREIGN KEY (product_id) REFERENCES product(product_id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES category(category_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS "order" (
  order_id SERIAL PRIMARY KEY,
  buyer_id INT NOT NULL,
  product_id INT NOT NULL,
  store_id INT NOT NULL,
  total_price INT NOT NULL,
  shipping_address VARCHAR(255) NOT NULL,
  status VARCHAR(20) DEFAULT 'waiting_approval'
    CHECK (status IN ('waiting_approval', 'approved', 'rejected', 'on_delivery', 'received')),
  reject_reason TEXT,
  confirmed_at TIMESTAMP,
  delivery_time TIMESTAMP,
  received_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  is_deleted BOOLEAN DEFAULT FALSE,
  CONSTRAINT fk_order_buyer FOREIGN KEY (buyer_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_order_store FOREIGN KEY (store_id) REFERENCES store(store_id) ON DELETE CASCADE,
  CONSTRAINT fk_order_product FOREIGN KEY (product_id) REFERENCES product(product_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS auctions (
  auction_id SERIAL PRIMARY KEY,
  product_id INT NOT NULL,
  starting_price INT NOT NULL,
  current_price INT NOT NULL DEFAULT 0,
  min_increment INT NOT NULL,
  quantity INT NOT NULL,
  start_time TIMESTAMP NOT NULL,
  end_time TIMESTAMP,
  status VARCHAR(20) DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'active', 'ended', 'cancelled')),
  winner_id INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  is_deleted BOOLEAN DEFAULT FALSE,
  FOREIGN KEY (product_id) REFERENCES product(product_id) ON DELETE CASCADE,
  FOREIGN KEY (winner_id) REFERENCES users(user_id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS auction_bids (
  bid_id SERIAL PRIMARY KEY,
  auction_id INT NOT NULL,
  bidder_id INT NOT NULL,
  bid_amount INT NOT NULL,
  bid_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  is_deleted BOOLEAN DEFAULT FALSE,
  FOREIGN KEY (auction_id) REFERENCES auctions(auction_id) ON DELETE CASCADE,
  FOREIGN KEY (bidder_id) REFERENCES users(user_id) ON DELETE CASCADE
);


CREATE TABLE IF NOT EXISTS chat_room (
  store_id INT NOT NULL,
  buyer_id INT NOT NULL,
  last_message_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  is_deleted BOOLEAN DEFAULT FALSE,
  PRIMARY KEY (store_id, buyer_id),
  FOREIGN KEY (store_id) REFERENCES store(store_id) ON DELETE CASCADE,
  FOREIGN KEY (buyer_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS chat_messages (
  message_id SERIAL PRIMARY KEY,
  store_id INT NOT NULL,
  buyer_id INT NOT NULL,
  sender_id INT NOT NULL,
  message_type VARCHAR(20) NOT NULL CHECK (message_type IN ('text', 'image', 'item_preview')),
  content TEXT NOT NULL,
  product_id INT,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  is_deleted BOOLEAN DEFAULT FALSE,
  FOREIGN KEY (store_id, buyer_id) REFERENCES chat_room(store_id, buyer_id) ON DELETE CASCADE,
  FOREIGN KEY (sender_id) REFERENCES users(user_id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES product(product_id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  subscription_id SERIAL PRIMARY KEY,
  user_id INT NOT NULL,
  endpoint TEXT NOT NULL,
  p256dh_key VARCHAR(255) NOT NULL,
  auth_key VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS push_preferences (
  user_id INT PRIMARY KEY,
  chat_enabled BOOLEAN DEFAULT TRUE,
  auction_enabled BOOLEAN DEFAULT TRUE,
  order_enabled BOOLEAN DEFAULT TRUE,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS user_feature_access (
  access_id SERIAL PRIMARY KEY,
  user_id INT,
  feature_name VARCHAR(20) NOT NULL CHECK (feature_name IN ('checkout_enabled', 'chat_enabled', 'auction_enabled')),
  is_enabled BOOLEAN DEFAULT TRUE,
  reason TEXT,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION check_user_role_before_insert_store_fn()
RETURNS TRIGGER AS $$
DECLARE user_role VARCHAR(10);
BEGIN
  SELECT role INTO user_role FROM users WHERE user_id = NEW.user_id;
  IF user_role <> 'SELLER' THEN
    RAISE EXCEPTION 'Hanya user dengan role SELLER yang dapat membuat toko.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION check_user_role_before_insert_to_cart_fn()
RETURNS TRIGGER AS $$
DECLARE user_role VARCHAR(10);
BEGIN
  SELECT role INTO user_role FROM users WHERE user_id = NEW.buyer_id;
  IF user_role <> 'BUYER' THEN
    RAISE EXCEPTION 'Hanya user dengan role BUYER yang dapat tambah cart.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION create_push_preferences_for_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO push_preferences (user_id, chat_enabled, auction_enabled, order_enabled)
  VALUES (NEW.user_id, TRUE, TRUE, TRUE);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION create_feature_access_for_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO user_feature_access (user_id, feature_name, is_enabled, reason)
  VALUES 
    (NEW.user_id, 'checkout_enabled', TRUE, 'Default access'),
    (NEW.user_id, 'chat_enabled', TRUE, 'Default access'),
    (NEW.user_id, 'auction_enabled', TRUE, 'Default access');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_store_updated_at
BEFORE UPDATE ON store
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_product_updated_at
BEFORE UPDATE ON product
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_cart_item_updated_at
BEFORE UPDATE ON cart_item
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_chat_room_updated_at
BEFORE UPDATE ON chat_room
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_push_preferences_updated_at
BEFORE UPDATE ON push_preferences
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_user_feature_access_updated_at
BEFORE UPDATE ON user_feature_access
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER check_user_role_before_insert_store
BEFORE INSERT ON store
FOR EACH ROW
EXECUTE FUNCTION check_user_role_before_insert_store_fn();

CREATE TRIGGER check_user_role_before_insert_to_cart
BEFORE INSERT ON cart_item
FOR EACH ROW
EXECUTE FUNCTION check_user_role_before_insert_to_cart_fn();

CREATE TRIGGER trg_create_push_preferences
AFTER INSERT ON users
FOR EACH ROW
EXECUTE FUNCTION create_push_preferences_for_new_user();

CREATE TRIGGER trg_create_feature_access
AFTER INSERT ON users
FOR EACH ROW
EXECUTE FUNCTION create_feature_access_for_new_user();

CREATE INDEX idx_users_email ON users(email) WHERE is_deleted = FALSE;
CREATE INDEX idx_users_role ON users(role) WHERE is_deleted = FALSE;

CREATE INDEX idx_store_user_id ON store(user_id) WHERE is_deleted = FALSE;
CREATE INDEX idx_store_name ON store(store_name) WHERE is_deleted = FALSE;

CREATE INDEX idx_product_store_id ON product(store_id) WHERE is_deleted = FALSE;
CREATE INDEX idx_product_name ON product(product_name) WHERE is_deleted = FALSE;
CREATE INDEX idx_product_price ON product(price) WHERE is_deleted = FALSE;

CREATE INDEX idx_cart_buyer_id ON cart_item(buyer_id) WHERE is_deleted = FALSE;
CREATE INDEX idx_cart_product_id ON cart_item(product_id) WHERE is_deleted = FALSE;

CREATE INDEX idx_category_name ON category(name) WHERE is_deleted = FALSE;
CREATE INDEX idx_category_item_product ON category_item(product_id) WHERE is_deleted = FALSE;
CREATE INDEX idx_category_item_category ON category_item(category_id) WHERE is_deleted = FALSE;

CREATE INDEX idx_order_buyer_id ON "order"(buyer_id) WHERE is_deleted = FALSE;
CREATE INDEX idx_order_store_id ON "order"(store_id) WHERE is_deleted = FALSE;
CREATE INDEX idx_order_status ON "order"(status) WHERE is_deleted = FALSE;
CREATE INDEX idx_order_created_at ON "order"(created_at DESC) WHERE is_deleted = FALSE;

CREATE INDEX idx_auction_product_id ON auctions(product_id) WHERE is_deleted = FALSE;
CREATE INDEX idx_auction_status ON auctions(status) WHERE is_deleted = FALSE;
CREATE INDEX idx_auction_end_time ON auctions(end_time) WHERE is_deleted = FALSE;

CREATE INDEX idx_auction_bids_auction_id ON auction_bids(auction_id) WHERE is_deleted = FALSE;
CREATE INDEX idx_auction_bids_bidder_id ON auction_bids(bidder_id) WHERE is_deleted = FALSE;
CREATE INDEX idx_auction_bids_bid_time ON auction_bids(bid_time DESC) WHERE is_deleted = FALSE;

CREATE INDEX idx_chat_room_buyer_id ON chat_room(buyer_id) WHERE is_deleted = FALSE;
CREATE INDEX idx_chat_room_store_id ON chat_room(store_id) WHERE is_deleted = FALSE;
CREATE INDEX idx_chat_messages_chat_room ON chat_messages(store_id, buyer_id) WHERE is_deleted = FALSE;
CREATE INDEX idx_chat_messages_sender ON chat_messages(sender_id) WHERE is_deleted = FALSE;
CREATE INDEX idx_chat_messages_created_at ON chat_messages(created_at DESC) WHERE is_deleted = FALSE;

CREATE INDEX idx_push_subscriptions_user_id ON push_subscriptions(user_id);

CREATE INDEX idx_user_feature_access_user_id ON user_feature_access(user_id);
CREATE INDEX idx_user_feature_access_feature ON user_feature_access(feature_name);

SELECT 'Schema created successfully!' AS status;