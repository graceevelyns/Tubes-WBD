<?php
if (session_status() === PHP_SESSION_NONE) {
  session_start();
}

require_once dirname(__DIR__) . '/lib/Database.php';
require_once dirname(__DIR__) . '/lib/Response.php';

use Lib\Database;
use Lib\Response;

header('Content-Type: application/json');

$action = $_GET['action'] ?? '';

if ($action === 'exportPerformanceCSV') {
  exportPerformanceCSV();
}

function exportPerformanceCSV()
{
  try {
    $user_id = $_SESSION['user_id'];
    $pdo = Database::pdo();

    $storeStmt = $pdo->prepare("
      SELECT s.*, u.email, u.address
      FROM store s
      JOIN users u ON s.user_id = u.user_id
      WHERE s.user_id = ? AND s.is_deleted = FALSE
      LIMIT 1
    ");
    $storeStmt->execute([$user_id]);
    $store = $storeStmt->fetch(PDO::FETCH_ASSOC);

    if (!$store) {
      return Response::json(['success' => false, 'message' => 'Store not found'], 404);
    }

    $store_id = $store['store_id'];

    $statsStmt = $pdo->prepare("
      SELECT
        COUNT(DISTINCT p.product_id) as total_products,
        COALESCE(SUM(p.stock), 0) as total_stock,
        COUNT(CASE WHEN p.stock > 0 AND p.stock <= 10 THEN 1 END) as low_stock_products,
        COUNT(CASE WHEN p.stock = 0 THEN 1 END) as out_of_stock_products
      FROM product p
      WHERE p.store_id = ? AND p.is_deleted = FALSE
    ");
    $statsStmt->execute([$store_id]);
    $stats = $statsStmt->fetch(PDO::FETCH_ASSOC);

    $orderStmt = $pdo->prepare("
      SELECT
        COUNT(CASE WHEN o.status = 'waiting_approval' THEN 1 END) as pending_orders,
        COUNT(CASE WHEN o.status = 'received' THEN 1 END) as completed_orders,
        COUNT(CASE WHEN o.status = 'rejected' THEN 1 END) as cancelled_orders,
        COALESCE(SUM(CASE WHEN o.status = 'received' THEN o.total_price ELSE 0 END), 0) as total_revenue,
        COUNT(CASE WHEN o.status = 'received' THEN 1 END) as total_items_sold
      FROM \"order\" o
      WHERE o.store_id = ? AND o.is_deleted = FALSE
    ");
    $orderStmt->execute([$store_id]);
    $orderStats = $orderStmt->fetch(PDO::FETCH_ASSOC);

    $productsStmt = $pdo->prepare("
      SELECT
        p.product_id,
        p.product_name,
        p.price,
        p.stock,
        c.name as category_name,
        COUNT(CASE WHEN o.status = 'received' THEN 1 END) as total_sold,
        COALESCE(SUM(CASE WHEN o.status = 'received' THEN o.total_price ELSE 0 END), 0) as revenue
      FROM product p
      LEFT JOIN category_item ci ON p.product_id = ci.product_id AND ci.is_deleted = FALSE
      LEFT JOIN category c ON ci.category_id = c.category_id AND c.is_deleted = FALSE
      LEFT JOIN \"order\" o ON p.product_id = o.product_id AND o.is_deleted = FALSE
      WHERE p.store_id = ? AND p.is_deleted = FALSE
      GROUP BY p.product_id, p.product_name, p.price, p.stock, c.name
      ORDER BY total_sold DESC
    ");
    $productsStmt->execute([$store_id]);
    $products = $productsStmt->fetchAll(PDO::FETCH_ASSOC);

    $csv_data = [];

    $csv_data[] = ['LAPORAN PERFORMA TOKO'];
    $csv_data[] = ['Generated at', date('Y-m-d H:i:s')];
    $csv_data[] = [];

    $csv_data[] = ['INFORMASI TOKO'];
    $csv_data[] = ['Nama Toko', $store['store_name']];
    $csv_data[] = ['Deskripsi', $store['store_description'] ?? '-'];
    $csv_data[] = ['Email', $store['email'] ?? '-'];
    $csv_data[] = ['Alamat', $store['address'] ?? '-'];
    $csv_data[] = [];

    $csv_data[] = ['STATISTIK UMUM'];
    $csv_data[] = ['Total Produk Unik', $stats['total_products']];
    $csv_data[] = ['Total Stok Tersedia', $stats['total_stock']];
    $csv_data[] = ['Produk Stok Menipis (<= 10)', $stats['low_stock_products']];
    $csv_data[] = ['Produk Habis', $stats['out_of_stock_products']];
    $csv_data[] = [];

    $csv_data[] = ['STATISTIK PESANAN'];
    $csv_data[] = ['Pending Orders', $orderStats['pending_orders']];
    $csv_data[] = ['Completed Orders', $orderStats['completed_orders']];
    $csv_data[] = ['Cancelled Orders', $orderStats['cancelled_orders']];
    $csv_data[] = ['Total Items Sold', $orderStats['total_items_sold']];
    $csv_data[] = ['Total Revenue (Rp)', number_format($orderStats['total_revenue'], 0, ',', '.')];
    $csv_data[] = [];

    $csv_data[] = ['DETAIL PERFORMA PRODUK'];
    $csv_data[] = ['No', 'Product ID', 'Product Name', 'Category', 'Price (Rp)', 'Stock', 'Total Sold', 'Revenue (Rp)', 'Stock Status'];

    $no = 1;
    foreach ($products as $product) {
      $stock_status = 'In Stock';
      if ($product['stock'] == 0) {
        $stock_status = 'Out of Stock';
      } elseif ($product['stock'] <= 10) {
        $stock_status = 'Low Stock';
      }

      $csv_data[] = [
        $no++,
        $product['product_id'],
        $product['product_name'],
        $product['category_name'] ?? '-',
        number_format($product['price'], 0, ',', '.'),
        $product['stock'],
        $product['total_sold'],
        number_format($product['revenue'], 0, ',', '.'),
        $stock_status
      ];
    }

    $csv_data[] = [];
    $csv_data[] = ['TOP 10 PRODUK TERLARIS'];
    $csv_data[] = ['Rank', 'Product Name', 'Total Sold', 'Revenue (Rp)'];

    $rank = 1;
    $topProducts = array_slice($products, 0, 10);
    foreach ($topProducts as $product) {
      if ($product['total_sold'] > 0) {
        $csv_data[] = [
          $rank++,
          $product['product_name'],
          $product['total_sold'],
          number_format($product['revenue'], 0, ',', '.')
        ];
      }
    }

    $csv_data[] = [];
    
    $output = fopen('php://temp', 'r+');
    foreach ($csv_data as $row) {
      fputcsv($output, $row);
    }
    rewind($output);
    $csv_content = stream_get_contents($output);
    fclose($output);

    return Response::json([
      'success' => true,
      'data' => [
        'csv_data' => base64_encode($csv_content),
        'filename' => 'performance_report_' . $store['store_name'] . '_' . date('Y-m-d') . '.csv'
      ]
    ], 200);

  } catch (Throwable $e) {
    error_log('Export CSV error: ' . $e->getMessage());
    return Response::json(['success' => false, 'message' => 'Failed to export data: ' . $e->getMessage()], 500);
  }
}
