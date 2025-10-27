<?php
require_once __DIR__ . '/config.php';

$request_uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$request_uri = trim($request_uri, '/');

if (strpos($request_uri, 'api/') === 0) {
    header('Content-Type: application/json');
    $route = substr($request_uri, 4);
    
    $route_parts = explode('/', $route);
    $api_file = array_shift($route_parts);
    $api_file = preg_replace('/[^a-z0-9_-]/', '', $api_file);
    
    $api_path = __DIR__ . '/api/' . $api_file . '.php';
    
    if (file_exists($api_path)) {
        require_once $api_path;
    } else {
        http_response_code(404);
        echo json_encode(['error' => 'API endpoint not found']);
    }
    exit;
}

header('Content-Type: text/html; charset=UTF-8');
readfile(__DIR__ . '/public/index.html');