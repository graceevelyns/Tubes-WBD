<?php
require_once __DIR__ . '/../lib/Bootstrap.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Response.php';

use Lib\Database;
use Lib\Response;

$action = $_GET['action'];
$method = $_SERVER['REQUEST_METHOD'];

if ($action === 'getProductsCount' && $method === 'GET') {
    try {
        $pdo = Database::pdo();
        $totalStmt = $pdo->query("SELECT COUNT(*) AS total FROM product");
        $totalRow = $totalStmt->fetch();
        $total = (int) $totalRow['total'];

        return Response::json([
            'total_products' => $total
        ]);
    } catch (Throwable $e) {
        return Response::json(['error' => $e->getMessage()], 500);
    }
}

if ($action === 'getAllProducts' && $method === 'GET') {
    try {
        $pdo = Database::pdo();

        $page = max(1, (int) ($_GET['page'] ?? 1));
        $limit = max(1, min(100, (int) ($_GET['limit'] ?? 8)));
        $offset = ($page - 1) * $limit;

        $search = trim($_GET['search'] ?? '');
        $category_id = trim($_GET['category_id'] ?? '');
        $min_price = trim($_GET['min_price'] ?? '');
        $max_price = trim($_GET['max_price'] ?? '');
        $sort = $_GET['sort'] ?? 'stock_desc';

        $conditions = [];
        $params = [];

        if ($search !== '') {
            $conditions[] = "LOWER(a.product_name) LIKE LOWER(?)";
            $params[] = "%{$search}%";
        }

        if ($category_id !== '') {
            $conditions[] = "c.category_id = ?";
            $params[] = $category_id;
        }

        if ($min_price !== '') {
            $conditions[] = "a.price >= ?";
            $params[] = (float) $min_price;
        }

        if ($max_price !== '') {
            $conditions[] = "a.price <= ?";
            $params[] = (float) $max_price;
        }

        $whereSQL = '';
        if (!empty($conditions)) {
            $whereSQL = 'WHERE ' . implode(' AND ', $conditions);
        }

        $countSQL = "SELECT COUNT(DISTINCT a.product_id) AS total
            FROM product a
            JOIN store b ON b.store_id = a.store_id
            LEFT JOIN category_item c ON c.product_id = a.product_id
            $whereSQL
        ";
        $countStmt = $pdo->prepare($countSQL);
        foreach ($params as $i => $param) {
            $countStmt->bindValue($i + 1, $param);
        }
        $countStmt->execute();
        $total_filtered = (int) $countStmt->fetchColumn();

        $total_pages = max(1, ceil($total_filtered / $limit));

        $orderBy = match($sort) {
            'newest' => 'CASE WHEN a.stock = 0 THEN 1 ELSE 0 END, a.created_at DESC',
            'oldest' => 'CASE WHEN a.stock = 0 THEN 1 ELSE 0 END, a.created_at ASC',
            'name_asc' => 'CASE WHEN a.stock = 0 THEN 1 ELSE 0 END, a.product_name ASC',
            'name_desc' => 'CASE WHEN a.stock = 0 THEN 1 ELSE 0 END, a.product_name DESC',
            'price_asc' => 'CASE WHEN a.stock = 0 THEN 1 ELSE 0 END, a.price ASC',
            'price_desc' => 'CASE WHEN a.stock = 0 THEN 1 ELSE 0 END, a.price DESC',
            'stock_asc' => 'a.stock ASC',
            default => 'CASE WHEN a.stock = 0 THEN 1 ELSE 0 END, a.stock DESC',
        };

        $stmt = $pdo->prepare("SELECT  a.*, b.store_name
            FROM product a
            JOIN store b ON b.store_id = a.store_id
            LEFT JOIN category_item c ON c.product_id = a.product_id
            $whereSQL
            ORDER BY $orderBy
            LIMIT ? OFFSET ?
        ");
        foreach ($params as $i => $param) {
            $stmt->bindValue($i + 1, $param);
        }
        $stmt->bindValue(count($params) + 1, $limit, PDO::PARAM_INT);
        $stmt->bindValue(count($params) + 2, $offset, PDO::PARAM_INT);
        $stmt->execute();
        $products = $stmt->fetchAll(PDO::FETCH_ASSOC);

        return Response::json([
            'products' => $products,
            'page' => $page,
            'total_pages' => $total_pages,
            'total_products' => $total_filtered
        ]);
    } catch (Throwable $e) {
        return Response::json(['error' => $e->getMessage()], 500);
    }
}

if ($action === 'getProductsByStore' && $method === 'GET') {
    try {
        $pdo = Database::pdo();

        $store_id = (int) ($_GET['store_id'] ?? 0);
        $page = (int) ($_GET['page'] ?? 1);
        $limit = (int) ($_GET['limit'] ?? 10);
        $offset = ($page - 1) * $limit;

        $search = trim($_GET['search'] ?? '');
        $category_id = $_GET['category_id'] ?? '';
        $min_price = $_GET['min_price'] ?? '';
        $max_price = $_GET['max_price'] ?? '';

        $conditions = ["a.store_id = ?"];
        $params = [$store_id];

        if ($search !== '') {
            $conditions[] = "LOWER(a.product_name) LIKE LOWER(?)";
            $params[] = "%{$search}%";
        }

        if ($category_id !== '') {
            $conditions[] = "c.category_id = ?";
            $params[] = $category_id;
        }

        if ($min_price !== '') {
            $conditions[] = "a.price >= ?";
            $params[] = $min_price;
        }

        if ($max_price !== '') {
            $conditions[] = "a.price <= ?";
            $params[] = $max_price;
        }

        $whereSQL = 'WHERE ' . implode(' AND ', $conditions);

        $countSQL = "SELECT COUNT(DISTINCT a.product_id) AS total
            FROM product a
            JOIN store b ON b.store_id = a.store_id
            LEFT JOIN category_item c ON c.product_id = a.product_id
            $whereSQL
        ";
        $countStmt = $pdo->prepare($countSQL);
        foreach ($params as $i => $param) {
            $countStmt->bindValue($i + 1, $param);
        }
        $countStmt->execute();
        $total_filtered = (int) $countStmt->fetchColumn();

        $total_pages = max(1, ceil($total_filtered / $limit));

        $stmt = $pdo->prepare("SELECT a.*, b.store_name
            FROM product a
            JOIN store b ON b.store_id = a.store_id
            LEFT JOIN category_item c ON c.product_id = a.product_id
            $whereSQL
            ORDER BY a.stock DESC
            LIMIT ? OFFSET ?
        ");
        foreach ($params as $i => $param) {
            $stmt->bindValue($i + 1, $param);
        }
        $stmt->bindValue(count($params) + 1, $limit, PDO::PARAM_INT);
        $stmt->bindValue(count($params) + 2, $offset, PDO::PARAM_INT);
        $stmt->execute();
        $products = $stmt->fetchAll(PDO::FETCH_ASSOC);

        return Response::json([
            'products' => $products,
            'page' => $page,
            'total_pages' => $total_pages,
            'total_products' => $total_filtered
        ]);
    } catch (Throwable $e) {
        return Response::json(['error' => $e->getMessage()], 500);
    }
}
