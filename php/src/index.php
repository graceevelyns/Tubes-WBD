<?php
require_once __DIR__ . '/config.php';

$request_uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$request_uri = trim($request_uri, '/');

if (strpos($request_uri, 'api/') === 0) {
    header('Content-Type: application/json');
    $route = substr($request_uri, 4);

    $route_parts = explode('/', $route);
    $api_file = array_shift($route_parts);

    // Remove .php extension if present, then sanitize
    $api_file = preg_replace('/\.php$/', '', $api_file);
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

if (strpos($request_uri, 'pages/') === 0) {
    $safe_path = str_replace('..', '', $request_uri);
    $page_path = __DIR__ . '/public/' . $safe_path;

    if (file_exists($page_path) && is_file($page_path)) {
        $extension = pathinfo($page_path, PATHINFO_EXTENSION);
        if ($extension === 'php') {
            // Change to the page's directory so relative includes work correctly
            $original_dir = getcwd();
            chdir(dirname($page_path));
            require $page_path;
            chdir($original_dir);
        } else {
            header('Content-Type: text/html; charset=UTF-8');
            readfile($page_path);
        }
        exit;
    }
}

header('Content-Type: text/html; charset=UTF-8');
readfile(__DIR__ . '/public/index.html');