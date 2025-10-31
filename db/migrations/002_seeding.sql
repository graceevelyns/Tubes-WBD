INSERT INTO users (email, password, role, name, address, balance)
VALUES 
('grace@mail.com', '5eec0dc419aa8337bf725f026fda9c78c1cb1c642eeaff9d6e1112f37783e942', 'SELLER', 'Grace Alfan', 'Jakarta', 800000),
('jokowi@mail.com', '5eec0dc419aa8337bf725f026fda9c78c1cb1c642eeaff9d6e1112f37783e942', 'SELLER', 'Jokowi', 'Solo', 1200000),
('laut@mail.com', '5eec0dc419aa8337bf725f026fda9c78c1cb1c642eeaff9d6e1112f37783e942', 'SELLER', 'Laut Pradana', 'Surabaya', 900000),
('brian@mail.com', '5eec0dc419aa8337bf725f026fda9c78c1cb1c642eeaff9d6e1112f37783e942', 'BUYER', 'Brian Saputra', 'Bandung', 500000),
('rafif@mail.com', '5eec0dc419aa8337bf725f026fda9c78c1cb1c642eeaff9d6e1112f37783e942', 'BUYER', 'Rafif Hanif', 'Makassar', 450000),
('barru@mail.com', '5eec0dc419aa8337bf725f026fda9c78c1cb1c642eeaff9d6e1112f37783e942', 'BUYER', 'Barru Nugraha', 'Semarang', 600000);

INSERT INTO store (user_id, store_name, store_description, store_logo_path, balance)
VALUES 
(1, 'GraceMart', 'Toko alat tulis dan perlengkapan kantor', '/assets/minion.jpg', 1000000),
(2, 'Jokowi Store', 'Menjual produk lokal dan kebutuhan rumah tangga', '/assets/minion.jpg', 950000),
(3, 'LautShop', 'Menjual pakaian dan aksesoris pria', '/assets/minion.jpg', 870000);

INSERT INTO product (store_id, product_name, description, price, stock, main_image_path)
VALUES 
(1, 'Pulpen Hitam', 'Pulpen tinta halus warna hitam', 5000, 5, '/assets/minion.jpg'),
(1, 'Pensil 2B', 'Pensil kayu berkualitas tinggi', 3000, 200, '/assets/minion.jpg'),
(1, 'Penghapus Putih', 'Penghapus bersih tanpa bekas', 2000, 150, '/assets/minion.jpg'),
(1, 'Buku Catatan', 'Buku catatan A5 isi 80 halaman', 10000, 80, '/assets/minion.jpg'),
(1, 'Stapler Mini', 'Stapler kecil warna biru', 15000, 60, '/assets/minion.jpg'),
(1, 'Stapler Mini', 'Stapler kecil warna biru', 15000, 60, '/assets/minion.jpg'),
(1, 'Stapler Mini', 'Stapler kecil warna biru', 15000, 60, '/assets/minion.jpg'),
(1, 'Stapler Mini', 'Stapler kecil warna biru', 15000, 60, '/assets/minion.jpg'),
(1, 'Stapler Mini', 'Stapler kecil warna biru', 15000, 60, '/assets/minion.jpg'),
(1, 'Stapler Mini', 'Stapler kecil warna biru', 15000, 60, '/assets/minion.jpg'),
(1, 'Stapler Mini', 'Stapler kecil warna biru', 15000, 60, '/assets/minion.jpg'),
(1, 'Stapler Mini', 'Stapler kecil warna biru', 15000, 60, '/assets/minion.jpg'),
(1, 'Stapler Mini', 'Stapler kecil warna biru', 15000, 60, '/assets/minion.jpg'),
(1, 'Stapler Mini', 'Stapler kecil warna biru', 15000, 60, '/assets/minion.jpg'),
(1, 'Stapler Mini', 'Stapler kecil warna biru', 15000, 60, '/assets/minion.jpg'),
(1, 'Stapler Mini', 'Stapler kecil warna biru', 15000, 60, '/assets/minion.jpg'),
(1, 'Stapler Mini', 'Stapler kecil warna biru', 15000, 60, '/assets/minion.jpg'),
(1, 'Stapler Mini', 'Stapler kecil warna biru', 15000, 60, '/assets/minion.jpg'),
(2, 'Panci Stainless', 'Panci ukuran sedang tahan karat', 75000, 0, '/assets/minion.jpg'),
(2, 'Wajan Anti Lengket', 'Wajan dengan lapisan teflon hitam', 85000, 0, '/assets/minion.jpg'),
(2, 'Sapu Lantai', 'Sapu dengan gagang panjang dan kuat', 25000, 100, '/assets/minion.jpg'),
(2, 'Kain Pel', 'Kain pel serap tinggi', 20000, 70, '/assets/minion.jpg'),
(2, 'Dispenser Air', 'Dispenser mini untuk galon kecil', 150000, 15, '/assets/minion.jpg'),
(3, 'Kemeja Putih', 'Kemeja pria bahan katun slim fit', 90000, 50, '/assets/minion.jpg'),
(3, 'Celana Jeans', 'Jeans biru ukuran pria dewasa', 120000, 40, '/assets/minion.jpg'),
(3, 'Jaket Bomber', 'Jaket bomber warna hitam', 180000, 25, '/assets/minion.jpg'),
(3, 'Kaos Polos', 'Kaos polos bahan adem', 60000, 70, '/assets/minion.jpg'),
(3, 'Sepatu Sneakers', 'Sepatu sneakers warna putih', 250000, 30, '/assets/minion.jpg'),
(3, 'Topi Baseball', 'Topi baseball logo simple', 45000, 40, '/assets/minion.jpg'),
(3, 'Dompet Kulit', 'Dompet kulit sintetis pria', 85000, 50, '/assets/minion.jpg'),
(3, 'Ikat Pinggang', 'Sabuk kulit warna coklat', 65000, 60, '/assets/minion.jpg'),
(3, 'Jas Hujan', 'Jas hujan satu set warna abu', 70000, 35, '/assets/minion.jpg'),
(3, 'Kacamata Hitam', 'Kacamata gaya UV protection', 50000, 20, '/assets/minion.jpg');

INSERT INTO category (name)
VALUES 
('Alat Tulis'),
('Peralatan Rumah Tangga'),
('Pakaian Pria'),
('Aksesori');

INSERT INTO category_item (category_id, product_id)
VALUES 
(1, 1),
(1, 2),
(1, 3),
(1, 4),
(1, 5),
(2, 6),
(2, 7),
(2, 8),
(2, 9),
(2, 10),
(3, 11),
(3, 12),
(3, 13),
(3, 14),
(3, 15),
(4, 16),
(4, 17),
(4, 18),
(4, 19),
(4, 20);

INSERT INTO cart_item (buyer_id, product_id, quantity)
VALUES 
(4, 1, 3),
(4, 6, 1),
(5, 11, 2),
(5, 14, 1),
(6, 7, 1),
(6, 15, 2);

INSERT INTO "order" (buyer_id, product_id, store_id, total_price, shipping_address, status)
VALUES 
(4, 1, 1, 15000, 'Bandung', 'waiting_approval'),
(4, 2, 1, 75000, 'Bandung', 'approved'),
(5, 3, 1, 180000, 'Makassar', 'on_delivery'),
(6, 7, 2, 85000, 'Semarang', 'received'),
(5, 11, 3, 60000, 'Makassar', 'waiting_approval');
