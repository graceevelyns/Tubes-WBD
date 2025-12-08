CREATE TABLE IF NOT EXISTS product_review (
  review_id SERIAL PRIMARY KEY,
  order_id INT NOT NULL,
  product_id INT NOT NULL,
  buyer_id INT NOT NULL,
  rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  review_text TEXT CHECK (LENGTH(review_text) <= 500),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  is_hidden BOOLEAN DEFAULT FALSE,
  is_deleted BOOLEAN DEFAULT FALSE,
  FOREIGN KEY (order_id) REFERENCES "order"(order_id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES product(product_id) ON DELETE CASCADE,
  FOREIGN KEY (buyer_id) REFERENCES users(user_id) ON DELETE CASCADE,
  UNIQUE(order_id)
);

CREATE TABLE IF NOT EXISTS review_image (
  image_id SERIAL PRIMARY KEY,
  review_id INT NOT NULL,
  image_path VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  is_deleted BOOLEAN DEFAULT FALSE,
  FOREIGN KEY (review_id) REFERENCES product_review(review_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS review_reply (
  reply_id SERIAL PRIMARY KEY,
  review_id INT NOT NULL,
  seller_id INT NOT NULL,
  reply_text TEXT NOT NULL CHECK (LENGTH(reply_text) <= 500),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  is_deleted BOOLEAN DEFAULT FALSE,
  FOREIGN KEY (review_id) REFERENCES product_review(review_id) ON DELETE CASCADE,
  FOREIGN KEY (seller_id) REFERENCES users(user_id) ON DELETE CASCADE,
  UNIQUE(review_id)
);

CREATE TRIGGER trg_product_review_updated_at
BEFORE UPDATE ON product_review
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_review_reply_updated_at
BEFORE UPDATE ON review_reply
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_product_review_product_id ON product_review(product_id) WHERE is_deleted = FALSE AND is_hidden = FALSE;
CREATE INDEX idx_product_review_buyer_id ON product_review(buyer_id) WHERE is_deleted = FALSE;
CREATE INDEX idx_product_review_order_id ON product_review(order_id) WHERE is_deleted = FALSE;
CREATE INDEX idx_product_review_rating ON product_review(rating) WHERE is_deleted = FALSE;
CREATE INDEX idx_product_review_created_at ON product_review(created_at DESC) WHERE is_deleted = FALSE;

CREATE INDEX idx_review_image_review_id ON review_image(review_id) WHERE is_deleted = FALSE;
CREATE INDEX idx_review_reply_review_id ON review_reply(review_id) WHERE is_deleted = FALSE;
CREATE INDEX idx_review_reply_seller_id ON review_reply(seller_id) WHERE is_deleted = FALSE;

SELECT 'Reviews schema created successfully!' AS status;
