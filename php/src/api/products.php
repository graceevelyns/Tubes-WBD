<?php
require_once __DIR__ . '/../lib/Bootstrap.php';
require_once __DIR__ . '/../lib/Database.php';
require_once __DIR__ . '/../lib/Response.php';

use Lib\Database;
use Lib\Response;

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];
$pdo = Database::pdo();

if ($action === 'index' && $method === 'GET') {
    $rows = $pdo->query("SELECT id, name, price FROM products ORDER BY id DESC")->fetchAll();
    return Response::json($rows);
}

if ($action === 'show' && $method === 'GET') {
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) return Response::json(['error'=>'missing id'], 400);
    $stmt = $pdo->prepare("SELECT id, name, price, description FROM products WHERE id=?");
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    return $row ? Response::json($row) : Response::json(['error'=>'not found'],404);
}

Response::json(['error' => 'Not Found'], 404);
