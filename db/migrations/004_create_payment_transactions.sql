CREATE TABLE IF NOT EXISTS payment_transactions (
  payment_id SERIAL PRIMARY KEY,
  external_id VARCHAR(64) NOT NULL UNIQUE,
  user_id INT NOT NULL,
  order_id INT NULL,
  payment_type VARCHAR(20) NOT NULL CHECK (payment_type IN ('TOPUP', 'ORDER')),
  amount INT NOT NULL CHECK (amount > 0),
  status VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'success', 'failed', 'expired')),
  provider VARCHAR(50) NOT NULL DEFAULT 'MOCKPAY',
  signature VARCHAR(255) NOT NULL,
  payment_url TEXT,
  raw_payload JSONB,
  paid_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_payment_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_payment_order FOREIGN KEY (order_id) REFERENCES "order"(order_id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_payment_transactions_user_id ON payment_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_order_id ON payment_transactions(order_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_status ON payment_transactions(status);
CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_order_pending ON payment_transactions(order_id) WHERE payment_type = 'ORDER' AND status = 'pending';