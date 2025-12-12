<?php

namespace Lib;

class FeatureFlagHelper
{
    private static $nodeApiUrl;

    public static function init()
    {
        self::$nodeApiUrl = getenv('NODE_API_URL') ?: 'http://backend:8000';
    }
    public static function getFeatureAccess()
    {
        if (!self::$nodeApiUrl) {
            self::init();
        }

        // Get current user ID from session
        $userId = $_SESSION['user_id'] ?? null;

        // Default values if API call fails
        $defaultAccess = [
            'checkoutEnabled' => true,
            'checkoutReason' => null,
            'chatEnabled' => true,
            'chatReason' => null,
            'auctionEnabled' => true,
            'auctionReason' => null
        ];

        try {
            // Build URL with userId parameter if available
            $url = self::$nodeApiUrl . '/api/notifications/feature-access/public';
            if ($userId) {
                $url .= '?userId=' . urlencode($userId);
            }

            error_log("[FeatureFlagHelper] User ID: " . ($userId ?? 'null'));
            error_log("[FeatureFlagHelper] Fetching from: $url");

            $ch = curl_init($url);
            curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($ch, CURLOPT_TIMEOUT, 5);
            curl_setopt($ch, CURLOPT_HTTPHEADER, ['Content-Type: application/json']);

            $response = curl_exec($ch);
            $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);

            error_log("[FeatureFlagHelper] HTTP Code: $httpCode");
            error_log("[FeatureFlagHelper] Response: " . substr($response, 0, 500));

            if ($httpCode === 200 && $response) {
                $responseData = json_decode($response, true);
                error_log("[FeatureFlagHelper] Decoded response: " . json_encode($responseData));
                
                // Extract data from success response format
                if (isset($responseData['success']) && $responseData['success'] === true && isset($responseData['data'])) {
                    error_log("[FeatureFlagHelper] Returning data: " . json_encode($responseData['data']));
                    return $responseData['data'];
                }
            }

            error_log("Feature flags API returned HTTP $httpCode. Response: " . substr($response, 0, 200));
            error_log("[FeatureFlagHelper] Returning default access");
            return $defaultAccess;
        } catch (\Exception $e) {
            error_log("Feature flags error: " . $e->getMessage());
            error_log("[FeatureFlagHelper] Exception - Returning default access");
            return $defaultAccess;
        }
    }

    public static function isFeatureEnabled($featureName)
    {
        $access = self::getFeatureAccess();
        $key = $featureName . 'Enabled';
        return $access[$key] ?? true;
    }

    public static function getFeatureReason($featureName)
    {
        $access = self::getFeatureAccess();
        $key = $featureName . 'Reason';
        return $access[$key] ?? null;
    }
}
