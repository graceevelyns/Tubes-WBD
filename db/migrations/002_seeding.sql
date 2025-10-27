-- USER
INSERT INTO users (email, password, role, name, address, balance)
VALUES ('radhi@radhi.com', '5eec0dc419aa8337bf725f026fda9c78c1cb1c642eeaff9d6e1112f37783e942', 'SELLER', 'Radhiyya', 'Bandung', 500000);
-- password aslinya laptop

-- STORE
INSERT INTO store (user_id, store_name, store_description, store_logo_path, balance)
VALUES (1, 'Toko Radhi', 'Menjual perlengkapan rumah tangga', '/images/store_logo.png', 1000000);

-- PRODUCT
INSERT INTO product (store_id, product_name, description, price, stock, main_image_path)
VALUES (1, 'Kacamata', 'Kacamata item', 45000, 20, '/images/kacamata.png');

-- USER (BUYER)
INSERT INTO users (email, password, role, name, address, balance)
VALUES ('azfa@azfa.com', '5eec0dc419aa8337bf725f026fda9c78c1cb1c642eeaff9d6e1112f37783e942', 'BUYER', 'Azfa Hakim', 'Bandung', 300000);

-- CART_ITEM
INSERT INTO cart_item (buyer_id, product_id, quantity)
VALUES (2, 1, 2);

-- CATEGORY
INSERT INTO category (name)
VALUES ('Mata');

-- CATEGORY_ITEM
INSERT INTO category_item (category_id, product_id)
VALUES (1, 1);

-- ORDER
INSERT INTO "order" (buyer_id, store_id, total_price, shipping_address, status)
VALUES (2, 1, 90000, 'Depok', 'waiting_approval');
