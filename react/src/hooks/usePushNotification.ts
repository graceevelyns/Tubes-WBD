import { useState, useEffect } from 'react';
import { notificationService, NotificationService } from '@/services/notificationService';

interface UsePushNotificationReturn {
  isSupported: boolean;
  permission: NotificationPermission;
  subscription: PushSubscription | null;
  isLoading: boolean;
  error: string | null;
  subscribe: () => Promise<void>;
  unsubscribe: () => Promise<void>;
}

/**
 * Hook untuk mengelola Push Notifications
 * 
 * @example
 * ```tsx
 * function NotificationButton() {
 *   const { isSupported, permission, subscribe, unsubscribe } = usePushNotification();
 * 
 *   if (!isSupported) return <p>Browser tidak support</p>;
 * 
 *   return (
 *     <div>
 *       {permission !== 'granted' ? (
 *         <button onClick={subscribe}>Aktifkan Notifikasi</button>
 *       ) : (
 *         <button onClick={unsubscribe}>Nonaktifkan</button>
 *       )}
 *     </div>
 *   );
 * }
 * ```
 */
export function usePushNotification(): UsePushNotificationReturn {
  const [isSupported, setIsSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Check browser support and current permission
  useEffect(() => {
    const supported = NotificationService.isSupported();
    setIsSupported(supported);

    if (supported) {
      setPermission(NotificationService.getPermission());
      
      // Check existing subscription
      navigator.serviceWorker.ready.then(async (registration) => {
        const existingSubscription = await registration.pushManager.getSubscription();
        setSubscription(existingSubscription);
      }).catch(() => {
        // Silently handle error
      });
    }
  }, []);

  /**
   * Request notification permission and subscribe to push
   */
  const subscribe = async () => {
    if (!isSupported) {
      throw new Error('Push notifications not supported in this browser');
    }

    setIsLoading(true);
    setError(null);

    try {
      // 1. Request notification permission
      const perm = await NotificationService.requestPermission();
      setPermission(perm);

      if (perm !== 'granted') {
        throw new Error('Notification permission denied');
      }

      // 2. Register service worker if not already registered
      let registration = await navigator.serviceWorker.getRegistration();
      if (!registration) {
        registration = await navigator.serviceWorker.register('/sw.js', {
          scope: '/',
        });
      }

      // Wait for service worker to be ready
      await navigator.serviceWorker.ready;

      // 3. Get VAPID public key from backend
      const vapidPublicKey = await notificationService.getVapidPublicKey();

      if (!vapidPublicKey) {
        throw new Error('Failed to get VAPID public key');
      }

      // 4. Subscribe to push notifications
      const sub = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });

      // 5. Send subscription to backend
      await notificationService.subscribe({
        endpoint: sub.endpoint,
        keys: {
          p256dh: arrayBufferToBase64(sub.getKey('p256dh')),
          auth: arrayBufferToBase64(sub.getKey('auth')),
        },
      });

      setSubscription(sub);

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to enable notifications';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Unsubscribe from push notifications
   */
  const unsubscribe = async () => {
    if (!subscription) {
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // 1. Tell backend to remove subscription
      await notificationService.unsubscribe({
        endpoint: subscription.endpoint,
      });

      // 2. Unsubscribe from browser
      const success = await subscription.unsubscribe();
      
      if (success) {
        setSubscription(null);
      } else {
        throw new Error('Failed to unsubscribe');
      }

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to disable notifications';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return {
    isSupported,
    permission,
    subscription,
    isLoading,
    error,
    subscribe,
    unsubscribe,
  };
}

// Helper functions

/**
 * Convert URL-safe base64 to Uint8Array
 */
function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }

  return outputArray;
}

/**
 * Convert ArrayBuffer to base64 string
 */
function arrayBufferToBase64(buffer: ArrayBuffer | null): string {
  if (!buffer) return '';
  
  const bytes = new Uint8Array(buffer);
  let binary = '';
  
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  
  return window.btoa(binary);
}
