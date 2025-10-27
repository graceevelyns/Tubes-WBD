<?php
namespace Lib;
use PDO;

final class Database {
    public static function pdo(): PDO {
        static $pdo;
        if ($pdo) return $pdo;
        $host = $_ENV['DB_HOST'] ?? getenv('DB_HOST') ?: 'db';
        $port = $_ENV['DB_PORT'] ?? getenv('DB_PORT') ?: '5432';
        $db   = $_ENV['DB_NAME'] ?? getenv('DB_NAME') ?: 'nimonspedia';
        $user = $_ENV['DB_USER'] ?? getenv('DB_USER') ?: 'postgres';
        $pass = $_ENV['DB_PASS'] ?? getenv('DB_PASS') ?: 'postgres';

        $dsn = "pgsql:host={$host};port={$port};dbname={$db}";

        $pdo = new PDO($dsn, $user, $pass, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
        
        $pdo->exec("SET client_encoding TO 'UTF8'");

        return $pdo;
    }
}
