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

        $url = self::$nodeApiUrl . '/api/notifications/order';
        $payload = json_encode([
            'userId' => (int)$userId,
            'orderId' => (int)$orderId,
            'message' => $message
        ]);

        error_log("Sending order notification to: $url with payload: $payload");
        return self::sendRequest($url, $payload);
    }
    public static function sendChatNotification($userId, $chatRoomId, $content)
    {
        if (!self::$nodeApiUrl) {
            self::init();
        }

        $url = self::$nodeApiUrl . '/api/notifications/chat';
        $payload = json_encode([
            'userId' => (int)$userId,
            'chatRoomId' => $chatRoomId,
            'content' => $content
        ]);

        error_log("Sending chat notification to: $url");
        return self::sendRequest($url, $payload);
    }

    public static function sendAuctionNotification($userId, $auctionId, $message)
    {
        if (!self::$nodeApiUrl) {
            self::init();
        }

        $url = self::$nodeApiUrl . '/api/notifications/auction';
        $payload = json_encode([
            'userId' => (int)$userId,
            'auctionId' => (int)$auctionId,
            'message' => $message
        ]);

        error_log("Sending auction notification to: $url");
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
            $curlError = curl_error($ch);
            curl_close($ch);

            if ($curlError) {
                error_log("Notification CURL error: $curlError");
            }

            error_log("Notification sent to $url: HTTP $httpCode, Response: $response");

            return $httpCode >= 200 && $httpCode < 300;
        } catch (\Exception $e) {
            error_log("Notification error: " . $e->getMessage());
            return false;
        }
    }
}
