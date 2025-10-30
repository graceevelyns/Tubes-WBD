<?php

namespace Lib;

class SessionManager
{
    public static function initializeFromCookie()
    {
        if (isset($_SESSION['user_id'])) {
            return;
        }
        if (isset($_COOKIE['user_info'])) {
            $userInfo = json_decode($_COOKIE['user_info'], true);

            if ($userInfo && isset($userInfo['id'])) {
                try {
                    $pdo = Database::pdo();
                    $stmt = $pdo->prepare("SELECT user_id, email, role, name FROM users WHERE user_id = ?");
                    $stmt->execute([$userInfo['id']]);
                    $user = $stmt->fetch();

                    if ($user) {
                        $_SESSION['user_id'] = (int) $user['user_id'];
                        $_SESSION['role'] = $user['role'];
                        $_SESSION['user_name'] = $user['name'];
                        $_SESSION['email'] = $user['email'];

                        if ($user['role'] === 'BUYER') {
                            $balanceStmt = $pdo->prepare("SELECT balance FROM users WHERE user_id = ?");
                            $balanceStmt->execute([$user['user_id']]);
                            $_SESSION['balance'] = (int) $balanceStmt->fetchColumn();
                            $cartStmt = $pdo->prepare("SELECT COALESCE(SUM(quantity), 0) FROM cart_item WHERE buyer_id = ?");
                            $cartStmt->execute([$user['user_id']]);
                            $_SESSION['cart_count'] = (int) $cartStmt->fetchColumn();
                        } else if ($user['role'] === 'SELLER') {
                            $storeStmt = $pdo->prepare("SELECT store_name, balance FROM store WHERE user_id = ?");
                            $storeStmt->execute([$user['user_id']]);
                            $storeInfo = $storeStmt->fetch();
                            if ($storeInfo) {
                                $_SESSION['store_name'] = $storeInfo['store_name'];
                                $_SESSION['balance'] = (int) $storeInfo['balance'];
                            }
                        }
                    }
                } catch (\Throwable $e) {
                    setcookie('user_info', '', [
                        'expires' => time() - 3600,
                        'path' => '/',
                        'secure' => false,
                        'httponly' => false,
                        'samesite' => 'Lax'
                    ]);
                }
            }
        }
    }
}