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

  const subscribe = async () => {
    const supported = NotificationService.isSupported();
    
    if (!supported) {
      throw new Error('Push notifications not supported in this browser');
    }

    setIsLoading(true);
    setError(null);

    try {
      console.log('[usePushNotification] Step 1: Requesting permission...');
      // 1. Request notification permission
      const perm = await NotificationService.requestPermission();
      setPermission(perm);
      console.log('[usePushNotification] Permission result:', perm);

      if (perm !== 'granted') {
        throw new Error('Notification permission denied');
      }

      console.log('[usePushNotification] Step 2: Registering service worker...');
      // 2. Register service worker if not already registered
      let registration = await navigator.serviceWorker.getRegistration();
      if (!registration) {
        console.log('[usePushNotification] No existing registration, registering new one...');
        
        // Determine the correct service worker path based on current URL
        const swPath = window.location.pathname.startsWith('/new/') ? '/new/sw.js' : '/sw.js';
        console.log('[usePushNotification] Service worker path:', swPath);
        
        registration = await navigator.serviceWorker.register(swPath, {
          scope: window.location.pathname.startsWith('/new/') ? '/new/' : '/',
        });
      }
      console.log('[usePushNotification] Service worker registration:', registration);

      // Wait for service worker to be ready
      console.log('[usePushNotification] Waiting for service worker to be ready...');
      await navigator.serviceWorker.ready;
      console.log('[usePushNotification] Service worker is ready');

      console.log('[usePushNotification] Step 3: Getting VAPID public key...');
      // 3. Get VAPID public key from backend
      const vapidPublicKey = await notificationService.getVapidPublicKey();
      console.log('[usePushNotification] VAPID public key received:', vapidPublicKey ? 'YES' : 'NO');

      if (!vapidPublicKey) {
        throw new Error('Failed to get VAPID public key');
      }

      console.log('[usePushNotification] Step 4: Subscribing to push manager...');
      // 4. Subscribe to push notifications
      const sub = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });
      console.log('[usePushNotification] Push subscription created:', sub);

      console.log('[usePushNotification] Step 5: Sending subscription to backend...');
      // 5. Send subscription to backend
      await notificationService.subscribe({
        endpoint: sub.endpoint,
        keys: {
          p256dh: arrayBufferToBase64(sub.getKey('p256dh')),
          auth: arrayBufferToBase64(sub.getKey('auth')),
        },
      });
      console.log('[usePushNotification] Subscription sent to backend successfully');

      setSubscription(sub);
      console.log('[usePushNotification] Subscribe complete!');

    } catch (err) {
      console.error('[usePushNotification] Subscribe error:', err);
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
