# Nimonspedia Web Application

## Deskripsi Aplikasi

Nimonspedia adalah sebuah platform e-commerce yang memungkinkan pengguna untuk melakukan jual beli produk secara online. Aplikasi ini dibangun menggunakan PHP sebagai backend dan vanilla JavaScript sebagai frontend. Data disimpan dalam database PostgreSQL.

Fitur utama aplikasi meliputi:
- Autentikasi pengguna (login/register)
- Dashboard untuk pembeli dan penjual
- Manajemen produk dan pesanan untuk penjual
- Keranjang belanja untuk pembeli
- Sistem pemesanan dan checkout
- Riwayat pesanan
- Manajemen profil pengguna
- Sistem penjualan lelang
- Fitur Chat real-time
- Admin yang dapat mengelola fitur-fitur dan user

## Daftar Requirement

### Requirements Sistem
- Docker & Docker Compose
- Web browser modern (Chrome, Firefox, Safari, atau Edge)
- Koneksi internet untuk mengakses font dan asset eksternal

### Tech Stack
- Backend: PHP 8.2, Node.js
- Database: PostgreSQL 16, Redis
- Frontend: HTML5, CSS3, Vanilla JavaScript, React, TypeScript Tailwind CSS
- Container: Docker
- Web Server: Apache, Nginx

## Cara Instalasi

1. Clone repository ini
```bash
git clone https://github.com/Labpro-22/milestone-1-tugas-besar-if-3110-web-based-development-k01-17.git
cd milestone-1-tugas-besar-if-3110-web-based-development-k01-17
```

2. Pastikan Docker dan Docker Compose sudah terinstall
3. Build dan jalankan container dengan Docker Compose
```bash
docker-compose up --build
```

## Cara Menjalankan Server

1. Jalankan semua container dengan perintah:
```bash
docker-compose up --build
```

2. Tunggu hingga semua service (database, migrator, dan web) selesai diinisialisasi
3. Akses aplikasi melalui browser di alamat:
```
http://localhost
```

4. Untuk menghentikan server, gunakan:
```bash
docker-compose down -v
```

## Tangkapan Layar Aplikasi

### Halaman Login
![Login Page](screenshots/login.png)

### Halaman Register
![Register Page](screenshots/register.png)

### Dashboard Pembeli
![Buyer Dashboard](screenshots/buyer-dashboard.png)

### Profil Pembeli
![Buyer Profile](screenshots/buyer-profile.png)

### Keranjang Belanja
![Shopping Cart](screenshots/shopping-cart.png)

### Halaman Checkout
![Checkout Page](screenshots/checkout.png)

### Riwayat Pesanan
![Order History](screenshots/order-history.png)

### Detail Pesanan
![Order Detail](screenshots/order-detail.png)

### Detail Produk
![Product Detail](screenshots/product-detail.png)

### Detail Toko
![Store Detail](screenshots/store-detail.png)

### Dashboard Penjual
![Seller Dashboard](screenshots/seller-dashboard.png)

### Manajemen Pesanan
![Order Management](screenshots/order-management.png)

### Manajemen Produk
![Product Management](screenshots/product-management.png)

### Edit Produk
![Edit Product](screenshots/edit-product.png)

### Tambah Produk
![Add Product](screenshots/add-product.png)

### Login Admin
![Admin Login](screenshots/admin-login.png)

### User Management
![User Management](screenshots/user-management.png)

### Halaman Auction Pembeli
![Auction Page](screenshots/auction-page.png)

### Halaman Buat Lelang
![Create Auction](screenshots/create-lelang.png)

### Halaman Detail Lelang
![Auction Detail](screenshots/auction-detail.png)

### Halaman Auction ketika disabled
![Auction Disabled](screenshots/auction-disabled.png)

### Halaman Chat
![Chat](screenshots/chat.png)

## Tangkapan Layar Lighthouse 
### LighthouseLogin Admin
![Admin Login](screenshots/lighthouse-admin-login.png)

### Lighthouse User Management
![User Management](screenshots/lighthouse-user-management.png)

### Lighthouse Halaman Login
![Login Page](screenshots/lighthouse-login.png)

### Lighthouse Halaman Register
![Register Page](screenshots/lighthouse-register.png)

### Lighthouse Dashboard Pembeli
![Buyer Dashboard](screenshots/lighthouse-buyer-dashboard.png)

### Lighthouse Profil Pembeli
![Buyer Profile](screenshots/lighthouse-buyer-profile.png)

### Lighthouse Keranjang Belanja
![Shopping Cart](screenshots/lighthouse-shopping-cart.png)

### Lighthouse Halaman Checkout
![Checkout Page](screenshots/lighthouse-checkout.png)

### Lighthouse Riwayat Pesanan
![Order History](screenshots/lighthouse-order-history.png)

### Lighthouse Detail Pesanan
![Order Detail](screenshots/lighthouse-order-detail.png)

### Lighthouse Detail Produk
![Product Detail](screenshots/lighthouse-product-detail.png)

### Lighthouse Detail Toko
![Store Detail](screenshots/lighthouse-store-detail.png)

### Lighthouse Dashboard Penjual
![Seller Dashboard](screenshots/lighthouse-seller-dashboard.png)

### Lighthouse Manajemen Pesanan
![Order Management](screenshots/lighthouse-order-management.png)

### Lighthouse Manajemen Produk
![Product Management](screenshots/lighthouse-product-management.png)

### Lighthouse Edit Produk
![Edit Product](screenshots/lighthouse-edit-product.png)

### Lighthouse Tambah Produk
![Add Product](screenshots/lighthouse-add-product.png)


## Pembagian Tugas

### server-side
- auth : 13523115
- cart : 13523005
- create : 13523087
- export : 13523115
- orders : 13523005
- products : 13523115
- store : 13523115
- users : 13523087
- database : 13523115
- chat : 13523005, 13523115
- notification : 13523115
- auction : 13523115
- admin : 13523087

### client-side
- login : 13523115
- register : 13523115
- Dashboard pembeli : 13523115
- Profil pembeli : 13523087
- Keranjang belanja : 13523005
- Checkout : 13523005
- Riwayat pesanan :13523005
- Detail pesanan : 13523005
- Detail produk : 13523087
- Detail toko : 13523087
- Dashboard penjual : 13523115
- Manajemen pesanan : 13523005
- Manajemen produk : 13523115
- Edit produk : 13523087
- Tambah produk : 13523087
- chat : 13523005,13523115
- notification : 13523115
- auction : 13523115
- admin : 13523087

## bonus
- Responsive: 13523005, 13523087, 13523115
- UI/UX seperti Tokopedia: 13523087
- Data Export: 13523115
- Advanced Search: 13523115
- Google Lighthouse: 13523005, 13523087, 13523115