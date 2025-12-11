<?php

namespace Lib;

class NotificationHelper
{
    private static $nodeApiUrl;

    public static function init()
    {
        self::$nodeApiUrl = getenv('NODE_API_URL') ?: 'http://backend:8000';
    }

    public static function sendOrderNotification($userId, $orderId, $message)
    {
        if (!self::$nodeApiUrl) {
            self::init();
        }

        $url = self::$nodeApiUrl . '/api/notification/order';
        $payload = json_encode([
            'userId' => (int)$userId,
            'orderId' => (int)$orderId,
            'message' => $message
        ]);

        return self::sendRequest($url, $payload);
    }
    public static function sendChatNotification($userId, $chatRoomId, $content)
    {
        if (!self::$nodeApiUrl) {
            self::init();
        }

        $url = self::$nodeApiUrl . '/api/notification/chat';
        $payload = json_encode([
            'userId' => (int)$userId,
            'chatRoomId' => $chatRoomId,
            'content' => $content
        ]);

        return self::sendRequest($url, $payload);
    }

    public static function sendAuctionNotification($userId, $auctionId, $message)
    {
        if (!self::$nodeApiUrl) {
            self::init();
        }

        $url = self::$nodeApiUrl . '/api/notification/auction';
        $payload = json_encode([
            'userId' => (int)$userId,
            'auctionId' => (int)$auctionId,
            'message' => $message
        ]);

        return self::sendRequest($url, $payload);
    }
    private static function sendRequest($url, $payload)
    {
        try {
            $ch = curl_init($url);
            curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($ch, CURLOPT_POST, true);
            curl_setopt($ch, CURLOPT_POSTFIELDS, $payload);
            curl_setopt($ch, CURLOPT_HTTPHEADER, [
                'Content-Type: application/json',
                'Content-Length: ' . strlen($payload)
            ]);
            curl_setopt($ch, CURLOPT_TIMEOUT, 5); // 5 seconds timeout

            $response = curl_exec($ch);
            $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);

            error_log("Notification sent to $url: HTTP $httpCode");

            return $httpCode >= 200 && $httpCode < 300;
        } catch (\Exception $e) {
            error_log("Notification error: " . $e->getMessage());
            return false;
        }
    }
}
