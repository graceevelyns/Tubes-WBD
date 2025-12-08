import { usePushNotification } from '@/hooks/usePushNotification';
import { useState } from 'react';
import { useToast } from './ToastContainer';

export function PushNotificationToggle() {
  const {
    isSupported,
    permission,
    subscription,
    isLoading,
    error,
    subscribe,
    unsubscribe,
  } = usePushNotification();

  const [showError, setShowError] = useState(false);
  const toast = useToast();

  const handleToggle = async () => {
    setShowError(false);
    try {
      if (permission === 'granted' && subscription) {
        await unsubscribe();
        toast.success('Notifikasi push berhasil dinonaktifkan');
      } else {
        await subscribe();
        toast.success('Notifikasi push berhasil diaktifkan');
      }
    } catch {
      setShowError(true);
    }
  };

  if (!isSupported) {
    return (
      <div className="p-4 rounded-lg bg-white border border-gray-200">
        <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-md text-yellow-800">
          Browser Anda tidak mendukung push notification
        </div>
      </div>
    );
  }

  if (permission === 'denied') {
    return (
      <div className="p-4 rounded-lg bg-white border border-gray-200">
        <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-800">
          Notifikasi diblokir. Silakan aktifkan di pengaturan browser Anda.
        </div>
      </div>
    );
  }

  const isEnabled = permission === 'granted' && subscription !== null;

  return (
    <div className="p-4 rounded-lg bg-white border border-gray-200">
      <div className="flex justify-between items-center gap-4">
        <div className="flex-1">
          <h3 className="text-base font-semibold mb-1">Push Notifications</h3>
          <p className="text-sm text-gray-600">Terima notifikasi untuk chat, auction, dan pesanan</p>
        </div>
        
        <label className="relative inline-block w-12 h-6 flex-shrink-0">
          <input
            type="checkbox"
            checked={isEnabled}
            onChange={handleToggle}
            disabled={isLoading}
            className="opacity-0 w-0 h-0 peer"
          />
          <span className="absolute cursor-pointer top-0 left-0 right-0 bottom-0 bg-gray-300 rounded-full transition-all duration-300 
                         peer-checked:bg-blue-600 peer-disabled:opacity-50 peer-disabled:cursor-not-allowed
                         before:absolute before:content-[''] before:h-4 before:w-4 before:left-1 before:bottom-1 before:bg-white before:rounded-full before:transition-all before:duration-300
                         peer-checked:before:translate-x-6"></span>
        </label>
      </div>

      {showError && error && (
        <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-md text-red-800">
          {error}
        </div>
      )}

      {isLoading && (
        <div className="mt-3 flex items-center justify-center text-gray-600">
          <span>Memproses...</span>
        </div>
      )}

      {isEnabled && (
        <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-md text-green-800">
          Notifikasi aktif
        </div>
      )}
    </div>
  );
}
