<?php
require_once __DIR__ . '/../config.php';

// Handle GET request
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    try {
        // Check if table exists
        $checkTable = $pdo->query("SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'store')");
        $tableExists = $checkTable->fetchColumn();
        
        if (!$tableExists) {
            http_response_code(500);
            echo json_encode(['error' => 'Store table does not exist. Run migrations first.']);
            exit;
        }
        
        // Check if looking for specific product
        $store_id = $_GET['store_id'] ?? null;

        if ($store_id) {
            $stmt = $pdo->prepare('SELECT * FROM store WHERE store_id = ?');
            $stmt->execute([$store_id]);
            $product = $stmt->fetch();
            
            if (!$product) {
                http_response_code(404);
                echo json_encode(['error' => 'Product not found']);
                exit;
            }
            
            echo json_encode($product);
        } else {
            // Get all products
            $stmt = $pdo->query('SELECT * FROM store ORDER BY store_id ASC');
            $products = $stmt->fetchAll();
            echo json_encode($products);
        }
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(['error' => 'Exception: ' . $e->getMessage()]);
    }
    exit;
}

// Handle POST request (add to cart, etc)
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true);
    // TODO: Implement cart logic
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);