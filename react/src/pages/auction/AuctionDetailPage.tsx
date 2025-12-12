import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { auctionService, auctionWebSocket } from '@/services/auctionService';
import { AuctionDetail, BidWithBidder } from '@/types/auction';
import { useAuth } from '@/contexts/AuthContext';
import { PhpUser, isPhpUser } from '@/types/auth';
import Button from '@/components/common/Button';
import Input from '@/components/common/Input';
import { usePushNotification } from '@/hooks/usePushNotification';
import { useToast } from '@/components/common/ToastContainer';
import { useConfirm } from '@/hooks/useConfirm';
import { notificationService, NotificationPreferences } from '@/services/notificationService';

export const AuctionDetailPage: React.FC = () => {
  const { id: auctionId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { authState } = useAuth();
  const toast = useToast();
  const { confirm, ConfirmComponent } = useConfirm();
  const [auctionDetail, setAuctionDetail] = useState<AuctionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [bidAmount, setBidAmount] = useState('');
  const [bidError, setBidError] = useState<string | null>(null);  
  const [placingBid, setPlacingBid] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [displayedBids, setDisplayedBids] = useState(10);
  const [userBalance, setUserBalance] = useState<number>(0);
  const [notificationSent30s, setNotificationSent30s] = useState(false);
  const [notificationSent10s, setNotificationSent10s] = useState(false);
  const previousHighestBidderRef = useRef<number | null>(null);
  const [notificationPreferences, setNotificationPreferences] = useState<NotificationPreferences | null>(null);

  // Feature flag state
  const [isAuctionFeatureEnabled, setIsAuctionFeatureEnabled] = useState(true);
  const [auctionDisabledReason, setAuctionDisabledReason] = useState<string | null>(null);

  const { permission, subscribe, isSupported } = usePushNotification();
  const [requestingPermission, setRequestingPermission] = useState(false);

  const requestPermission = async () => {
    setRequestingPermission(true);
    try {
      await subscribe();
    } catch (err) {
      console.error('Failed to subscribe to notifications:', err);
    } finally {
      setRequestingPermission(false);
    }
  };

  const user = isPhpUser(authState.user) ? authState.user : null;
  const userId = user?.id;
  const userRole = user?.role;
  const isBuyer = user?.role === 'buyer';
  const isSeller = user?.role === 'seller';

  useEffect(() => {
    console.log('[AuctionDetail] User info:', { userId, isBuyer, permission });
  }, [userId, isBuyer, permission]);

  useEffect(() => {
    const fetchPreferences = async () => {
      if (userId) {
        try {
          const prefs = await notificationService.getPreferences();
          console.log('[Notification Preferences]', prefs);
          setNotificationPreferences(prefs);
        } catch (error) {
          console.error('Failed to fetch notification preferences:', error);
          // Set default to true if fetch fails
          setNotificationPreferences({ chatEnabled: true, auctionEnabled: true, orderEnabled: true });
        }
      }
    };
    fetchPreferences();
  }, [userId]);

  // Check feature flags
  useEffect(() => {
    const checkFeatureFlags = async () => {
      try {
        const features = await notificationService.getFeatureAccess();
        setIsAuctionFeatureEnabled(features.auctionEnabled);
        setAuctionDisabledReason(features.auctionReason);
      } catch (error) {
        console.error('Failed to check feature flags:', error);
        // Default to enabled on error
        setIsAuctionFeatureEnabled(true);
        setAuctionDisabledReason(null);
      }
    };
    if (userId) {
      checkFeatureFlags();
    }
  }, [userId]);

  const fetchUserBalance = async () => {
    try {
      const { phpApi } = await import('@/services/phpApi');
      const session = await phpApi.getPhpSession();
      if (session.authenticated && session.user) {
        setUserBalance(session.user.balance);
      }
    } catch (error) {
      console.error('Failed to fetch user balance:', error);
    }
  };

  const fetchAuctionDetail = useCallback(async () => {
    console.log('Fetching auction detail for ID:', auctionId);
    if (!auctionId) return;

    try {
      setLoading(true);
      setError(null);

      console.log('Fetching auction detail for ID:', auctionId);
      const response = await auctionService.getAuctionDetail(parseInt(auctionId));
      console.log('Auction detail response:', response);

      const detailData = response;
      console.log('Extracted detail data:', detailData);

      setAuctionDetail(detailData);

      if (detailData?.bidHistory && detailData.bidHistory.length > 0) {
        previousHighestBidderRef.current = detailData.bidHistory[0].bidder_id;
      }

      if (detailData?.auction?.status === 'active') {
        const suggestedBid = detailData.auction.current_price + detailData.auction.min_increment;
        setBidAmount(suggestedBid.toString());
      }
    } catch (err: any) {
      console.error('Error fetching auction details:', err);
      setError(err.message || 'Failed to load auction details');
    } finally {
      setLoading(false);
    }
  }, [auctionId]);

  useEffect(() => {
    fetchAuctionDetail();
    
    if (isBuyer && user) {
      setUserBalance(user.balance || 0);
    }
  }, [fetchAuctionDetail, isBuyer, user]);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!auctionId) return;

    const connectAndSubscribe = async () => {
      try {
        await auctionWebSocket.connect();
        auctionWebSocket.subscribeToAuction(parseInt(auctionId));
      } catch (err) {
        console.log('WebSocket connection failed, real-time updates disabled');
      }
    };

    connectAndSubscribe();

    const handleNewBid = (data: any) => {
      if (data.auctionId === parseInt(auctionId!)) {
        // Check outbid notification BEFORE state update
        const wasHighestBidder = previousHighestBidderRef.current === userId;
        const newBidderIsNotUser = data.data.bidder_id !== userId;

        console.log('[Outbid Check]', {
          wasHighestBidder,
          newBidderIsNotUser,
          isBuyer,
          permission,
          auctionEnabled: notificationPreferences?.auctionEnabled,
          previousHighestBidder: previousHighestBidderRef.current,
          userId,
          newBidderId: data.data.bidder_id
        });

        if (wasHighestBidder && newBidderIsNotUser && isBuyer && permission === 'granted' && notificationPreferences?.auctionEnabled) {
          console.log('[Outbid] Showing notification');
          if ('Notification' in window && Notification.permission === 'granted') {
            const productName = auctionDetail?.auction.product_name || 'auction';
            new Notification('Anda Telah Tertandingi!', {
              body: `Penawaran Anda di lelang "${productName}" telah dikalahkan dengan bid Rp ${data.data.bid_amount.toLocaleString('id-ID')}`,
              icon: auctionDetail?.auction.main_image_path ? `http://localhost${auctionDetail.auction.main_image_path}` : undefined,
              tag: `outbid-${auctionId}-${Date.now()}`, // Unique tag to allow multiple notifications
            });
          }
        }

        // Update previousHighestBidderRef to new bidder
        previousHighestBidderRef.current = data.data.bidder_id;

        setAuctionDetail((prev) => {
          if (!prev) return prev;

          setNotificationSent30s(false);
          setNotificationSent10s(false);

          const newEndTime = new Date(Date.now() + 15000).toISOString();

          const updatedAuction = {
            ...prev.auction,
            current_price: data.data.current_price,
            total_bids: prev.auction.total_bids + 1,
            last_bid_time: data.data.bid_time,
            end_time: newEndTime, // Update end_time to 15 seconds from now
          };

          const newBid: BidWithBidder = {
            bid_id: data.data.bid_id,
            auction_id: parseInt(auctionId!),
            bidder_id: data.data.bidder_id,
            bid_amount: data.data.bid_amount,
            bid_time: data.data.bid_time,
            is_deleted: false,
            bidder_name: data.data.bidder_name,
          };

          const updatedBidHistory = [newBid, ...prev.bidHistory];

          const updatedUserBid =
            data.data.bidder_id === userId ? newBid : prev.userBid;

          const suggestedBid = data.data.current_price + prev.auction.min_increment;
          setBidAmount(suggestedBid.toString());

          return {
            auction: updatedAuction,
            bidHistory: updatedBidHistory,
            userBid: updatedUserBid,
          };
        });

        if (data.data.bidder_id === userId && isBuyer && user) {
          fetchUserBalance();
        }
      }
    };

    const handleAuctionEnded = (data: any) => {
      if (data.auctionId === parseInt(auctionId!)) {
        console.log('[Auction Ended - Full Data]', data);
        
        // winner_id is in data.data, not data directly
        const winnerId = data.data?.winner_id;
        const finalPrice = data.data?.final_price;
        
        console.log('[Auction Ended]', {
          winnerId,
          userId,
          isBuyer,
          permission,
          auctionEnabled: notificationPreferences?.auctionEnabled,
          isWinner: winnerId === userId
        });

        if (winnerId === userId && isBuyer && permission === 'granted' && notificationPreferences?.auctionEnabled) {
          console.log('[Winner] Showing notification');
          if ('Notification' in window && Notification.permission === 'granted') {
            const productName = auctionDetail?.auction.product_name || 'produk';
            const mainImage = auctionDetail?.auction.main_image_path;
            
            new Notification('Selamat! Anda Memenangkan Lelang!', {
              body: `Anda memenangkan lelang "${productName}" dengan harga final Rp ${finalPrice?.toLocaleString('id-ID')}. Order telah dibuat secara otomatis.`,
              icon: mainImage ? `http://localhost${mainImage}` : undefined,
              tag: `winner-${auctionId}`,
              requireInteraction: true,
            });
          }
        }
        
        fetchAuctionDetail();
      }
    };

    const handleAuctionActivated = (data: any) => {
      if (data.auctionId === parseInt(auctionId!)) {
        fetchAuctionDetail();
      }
    };

    auctionWebSocket.on('new_bid', handleNewBid);
    auctionWebSocket.on('auction_ended', handleAuctionEnded);
    auctionWebSocket.on('auction_activated', handleAuctionActivated);

    return () => {
      auctionWebSocket.unsubscribeFromAuction(parseInt(auctionId!));
      auctionWebSocket.off('new_bid', handleNewBid);
      auctionWebSocket.off('auction_ended', handleAuctionEnded);
      auctionWebSocket.off('auction_activated', handleAuctionActivated);
    };
  }, [auctionId, userId, fetchAuctionDetail, isBuyer, permission, auctionDetail]);

  useEffect(() => {
    if (!auctionDetail) return;
    
    const { auction, userBid } = auctionDetail;
    
    if (auction.status === 'active' && auction.end_time) {
      const endTime = new Date(auction.end_time);
      const timeLeft = endTime.getTime() - currentTime.getTime();
      const secondsLeft = Math.floor(timeLeft / 1000);

      if (secondsLeft <= 0) {
        setTimeout(() => {
          fetchAuctionDetail();
        }, 1000);
      }

      if (isBuyer && permission === 'granted' && userBid && notificationPreferences?.auctionEnabled) {
        const isWinning = auction.current_price === userBid.bid_amount;

        if (secondsLeft <= 30 && secondsLeft > 25 && !notificationSent30s && isWinning) {
          if ('Notification' in window) {
            new Notification('Lelang Akan Berakhir!', {
              body: `Lelang "${auction.product_name}" akan berakhir dalam 30 detik. Anda sedang memimpin!`,
              icon: auction.main_image_path ? `http://localhost${auction.main_image_path}` : undefined,
              tag: `ending-30s-${auctionId}`,
            });
          }
          setNotificationSent30s(true);
        }

        if (secondsLeft <= 10 && secondsLeft > 5 && !notificationSent10s && isWinning) {
          if ('Notification' in window) {
            new Notification('Lelang Hampir Selesai!', {
              body: `Lelang "${auction.product_name}" akan berakhir dalam 10 detik! Pastikan Anda tetap memimpin!`,
              icon: auction.main_image_path ? `http://localhost${auction.main_image_path}` : undefined,
              tag: `ending-10s-${auctionId}`,
              requireInteraction: true,
            });
          }
          setNotificationSent10s(true);
        }
      }
    }
  }, [auctionDetail, currentTime, isBuyer, permission, notificationSent30s, notificationSent10s, auctionId, fetchAuctionDetail, notificationPreferences?.auctionEnabled]);

  const getCountdown = (): string => {
    if (!auctionDetail || auctionDetail.auction.status !== 'active') {
      return '';
    }

    if (!auctionDetail.auction.end_time) {
      return 'Menunggu bid pertama...';
    }

    const endTime = new Date(auctionDetail.auction.end_time);
    const diff = endTime.getTime() - currentTime.getTime();

    if (diff <= 0) {
      return 'Berakhir...';
    }

    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  };

  const getTimeUntilStart = (): string => {
    if (!auctionDetail || auctionDetail.auction.status !== 'scheduled') {
      return '';
    }

    const startTime = new Date(auctionDetail.auction.start_time);
    const diff = startTime.getTime() - currentTime.getTime();

    if (diff <= 0) {
      return 'Memulai...';
    }

    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return `${days} hari ${hours % 24} jam`;
    } else if (hours > 0) {
      return `${hours} jam ${minutes % 60} menit`;
    } else if (minutes > 0) {
      return `${minutes} menit ${seconds % 60} detik`;
    } else {
      return `${seconds} detik`;
    }
  };

  const formatCurrency = (amount: number): string => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handlePlaceBid = async () => {
    if (!auctionDetail || !auctionId) return;

    if (!isAuctionFeatureEnabled) {
      toast.error(auctionDisabledReason || 'Fitur auction telah dinonaktifkan oleh admin');
      return;
    }

    setBidError(null);
    const amount = parseFloat(bidAmount);

    if (isNaN(amount) || amount <= 0) {
      const errorMsg = 'Jumlah bid tidak valid';
      setBidError(errorMsg);
      toast.error(errorMsg);
      return;
    }

    const minBid = auctionDetail.auction.current_price + auctionDetail.auction.min_increment;
    if (amount < minBid) {
      const errorMsg = `Bid minimal adalah ${formatCurrency(minBid)}`;
      setBidError(errorMsg);
      toast.error(errorMsg);
      return;
    }

    try {
      setPlacingBid(true);
      await auctionService.placeBid(parseInt(auctionId), amount);

      setBidError(null);
      toast.success('Bid berhasil ditempatkan!');
    } catch (err: any) {
      console.error('Error placing bid - Full error:', err);
      console.error('Error response:', err.response);
      console.error('Error response data:', err.response?.data);

      let errorMessage = 'Gagal menempatkan bid';

      if (err.response?.data?.error) {
        const errorObj = err.response.data.error;
        console.log('Error object:', errorObj);
        console.log('Error object type:', typeof errorObj);
        errorMessage = typeof errorObj === 'string' ? errorObj : (errorObj.message || errorMessage);
        console.log('Extracted error message:', errorMessage);
      } else if (err.message) {
        errorMessage = err.message;
      }

      console.log('Final error message:', errorMessage);

      if (errorMessage.toLowerCase().includes('insufficient balance') ||
          errorMessage.toLowerCase().includes('saldo tidak cukup')) {
        const insufficientBalanceMsg = 'Saldo tidak mencukupi. Silakan isi saldo terlebih dahulu.';
        console.log('Showing insufficient balance error');
        setBidError(insufficientBalanceMsg);
        toast.error(insufficientBalanceMsg);
      } else {
        console.log('Showing generic error:', errorMessage);
        setBidError(errorMessage);
        toast.error(errorMessage);
      }
    } finally {
      setPlacingBid(false);
    }
  };

  const handleCancelAuction = async () => {
    if (!auctionId || !auctionDetail) return;

    if (!isAuctionFeatureEnabled) {
      toast.error(auctionDisabledReason || 'Fitur auction telah dinonaktifkan oleh admin');
      return;
    }

    const confirmed = await confirm({
      title: 'Batalkan Lelang',
      message: 'Apakah Anda yakin ingin membatalkan lelang ini?' + 
        (auctionDetail.auction.total_bids > 0 
          ? ' Semua bid akan dikembalikan ke bidders.' 
          : ''),
      confirmText: 'Ya, Batalkan',
      cancelText: 'Tidak',
      variant: 'danger'
    });

    if (!confirmed) return;

    try {
      setActionLoading(true);
      await auctionService.cancelAuction(parseInt(auctionId));

      await fetchAuctionDetail();
      toast.success('Lelang berhasil dibatalkan' + 
        (auctionDetail.auction.total_bids > 0 ? '. Semua bid telah dikembalikan.' : ''));
    } catch (err: any) {
      toast.error(err.message || 'Gagal membatalkan lelang');
      console.error('Error cancelling auction:', err);
    } finally {
      setActionLoading(false);
    }
  };

  const isAuctionSeller = isSeller && auctionDetail && user?.storeId && auctionDetail.auction.store_id === user.storeId;

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Memuat detail lelang...</p>
        </div>
      </div>
    );
  }

  if (error || !auctionDetail) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600 text-lg mb-4">{error || 'Lelang tidak ditemukan'}</p>
          <Button onClick={() => navigate('/auction')} variant="secondary">
            Kembali ke Daftar Lelang
          </Button>
        </div>
      </div>
    );
  }

  const { auction, bidHistory, userBid } = auctionDetail;
  const countdown = getCountdown();
  const timeUntilStart = getTimeUntilStart();

  return (
    <>
      <ConfirmComponent />
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Back Button */}
          <button
            onClick={() => navigate('/auction')}
            className="text-gray-600 hover:text-gray-900 mb-6 flex items-center"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Kembali ke Daftar Lelang
          </button>

        {/* Feature Disabled Warning */}
        {!isAuctionFeatureEnabled && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-6 mb-6">
            <div className="flex items-start">
              <div className="flex-shrink-0">
                <svg className="h-6 w-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div className="ml-3 flex-1">
                <h3 className="text-sm font-medium text-red-800">
                  Fitur Auction Dinonaktifkan
                </h3>
                <p className="mt-2 text-sm text-red-700">
                  {auctionDisabledReason || 'Fitur auction telah dinonaktifkan oleh admin. Anda tidak dapat melakukan bid atau mengelola lelang.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {isBuyer && isSupported && permission !== 'granted' && auction.status === 'active' && isAuctionFeatureEnabled && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
            <div className="flex items-start">
              <div className="flex-shrink-0">
                <svg className="h-6 w-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
              </div>
              <div className="ml-3 flex-1">
                <h3 className="text-sm font-medium text-green-800">
                  Aktifkan Notifikasi Push
                </h3>
                <p className="mt-1 text-sm text-green-700">
                  Dapatkan notifikasi real-time saat di-outbid, menang lelang, atau lelang akan berakhir.
                </p>
                <button
                  onClick={requestPermission}
                  disabled={requestingPermission}
                  className="mt-3 inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {requestingPermission ? (
                    <>
                      <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Mengaktifkan...
                    </>
                  ) : (
                    <>
                      <svg className="-ml-1 mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                      </svg>
                      Aktifkan Notifikasi
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-lg shadow-sm overflow-hidden">
              <div className="relative h-96 bg-gray-200">
                {auction.main_image_path ? (
                  <img
                    src={`http://localhost${auction.main_image_path}`}
                    alt={auction.product_name}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.src = '/placeholder.png';
                    }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-400">
                    <svg className="w-24 h-24" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                )}
                <div className="absolute top-4 right-4">
                  <span
                    className={`px-4 py-2 rounded-full text-sm font-semibold ${
                      auction.status === 'active'
                        ? 'bg-green-100 text-green-800'
                        : auction.status === 'scheduled'
                        ? 'bg-green-50 text-green-700 border border-green-200'
                        : auction.status === 'ended'
                        ? 'bg-gray-100 text-gray-800'
                        : 'bg-yellow-100 text-yellow-800'
                    }`}
                  >
                    {auction.status === 'active' && 'SEDANG BERLANGSUNG'}
                    {auction.status === 'scheduled' && 'AKAN DATANG'}
                    {auction.status === 'ended' && 'BERAKHIR'}
                    {auction.status === 'cancelled' && 'DIBATALKAN'}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm p-6">
              <h1 className="text-3xl font-bold text-gray-900 mb-4">{auction.product_name}</h1>

              <div className="mb-4">
                <p className="text-sm text-gray-500">Toko</p>
                <a
                  href={`/pages/buyer/detailstore.php?store_id=${auction.store_id}`}
                  className="text-lg font-medium text-green-600 hover:text-green-700 hover:underline transition-colors"
                >
                  {auction.store_name}
                </a>
              </div>

              <div className="mb-4">
                <p className="text-sm text-gray-500">Deskripsi</p>
                <p className="text-gray-700 whitespace-pre-line" dangerouslySetInnerHTML={{ __html: auction.product_description }}></p>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-4 border-t">
                <div>
                  <p className="text-sm text-gray-500">Kuantitas</p>
                  <p className="text-lg font-medium text-gray-900">{auction.quantity} unit</p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-gray-900">Riwayat Penawaran</h2>
              </div>

              {bidHistory.length === 0 ? (
                <p className="text-gray-500 text-center py-8">Belum ada penawaran</p>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Penawar
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Jumlah
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Waktu
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {bidHistory.slice(0, displayedBids).map((bid, index) => (
                        <tr
                          key={bid.bid_id}
                          className={index === 0 ? 'bg-green-50' : ''}
                        >
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className="text-sm font-medium text-gray-900">
                              {bid.bidder_name}
                              {bid.bidder_id === userId && (
                                <span className="ml-2 text-xs text-green-600">(Anda)</span>
                              )}
                              {index === 0 && (
                                <span className="ml-2 px-2 py-1 text-xs font-semibold text-green-800 bg-green-100 rounded">
                                  Tertinggi
                                </span>
                              )}
                            </span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className="text-sm font-bold text-gray-900">
                              {formatCurrency(bid.bid_amount)}
                            </span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                            {formatDate(bid.bid_time)}
                          </td>
                        </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  
                  {bidHistory.length > displayedBids && (
                    <div className="mt-4 text-center">
                      <Button
                        onClick={() => setDisplayedBids(prev => prev + 10)}
                        variant="secondary"
                        size="sm"
                      >
                        Muat Lebih Banyak ({bidHistory.length - displayedBids} lainnya)
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Right Column - Auction Info & Actions */}
          <div className="space-y-6">
            {/* Auction Info */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-4">Informasi Lelang</h2>

              <div className="space-y-4">
                <div>
                  <p className="text-sm text-gray-500">Harga Awal</p>
                  <p className="text-lg font-medium text-gray-900">
                    {formatCurrency(auction.starting_price)}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-gray-500">Harga Saat Ini</p>
                  <p className="text-2xl font-bold text-green-600">
                    {formatCurrency(auction.current_price)}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-gray-500">Kenaikan Minimal</p>
                  <p className="text-lg font-medium text-gray-900">
                    {formatCurrency(auction.min_increment)}
                  </p>
                </div>

                <div className="pt-4 border-t">
                  <p className="text-sm text-gray-500">Waktu Mulai</p>
                  <p className="text-sm font-medium text-gray-900">
                    {formatDate(auction.start_time)}
                  </p>
                </div>

                {auction.status === 'active' && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                    <p className="text-sm text-green-600 font-medium mb-1">
                      {countdown === 'Menunggu bid pertama...' ? 'Status:' : 'Berakhir dalam:'}
                    </p>
                    <p className={`font-bold ${countdown === 'Menunggu bid pertama...' ? 'text-xl text-green-600' : 'text-3xl text-green-700'}`}>
                      {countdown}
                    </p>
                    {countdown === 'Menunggu bid pertama...' && (
                      <p className="text-xs text-green-500 mt-2">
                        Timer 15 detik akan dimulai setelah bid pertama masuk
                      </p>
                    )}
                  </div>
                )}

                {auction.status === 'scheduled' && timeUntilStart && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                    <p className="text-sm text-green-600 font-medium mb-1">Dimulai dalam:</p>
                    <p className="text-2xl font-bold text-green-700">{timeUntilStart}</p>
                  </div>
                )}

                {auction.status === 'ended' && auction.winner_id && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                    <p className="text-sm text-green-600 font-medium mb-1">Pemenang:</p>
                    <p className="text-lg font-bold text-green-700">
                      {bidHistory.find((b) => b.bidder_id === auction.winner_id)?.bidder_name || 'Unknown'}
                    </p>
                    <p className="text-sm text-green-600 mt-2">
                      Harga Akhir: {formatCurrency(auction.current_price)}
                    </p>
                  </div>
                )}

                {auction.status === 'ended' && !auction.winner_id && (
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <p className="text-sm text-gray-600">Lelang berakhir tanpa pemenang</p>
                  </div>
                )}
              </div>
            </div>

            {/* Bid Form (Buyers Only - Active Auctions) */}
            {isBuyer && auction.status === 'active' && !isAuctionSeller && (
              <div className="bg-white rounded-lg shadow-sm p-6">
                <h3 className="text-lg font-bold text-gray-900 mb-4">Tempatkan Penawaran</h3>

                {!isAuctionFeatureEnabled && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
                    <p className="text-red-700 text-sm font-medium">
                      {auctionDisabledReason || 'Fitur auction telah dinonaktifkan oleh admin. Anda tidak dapat melakukan bid.'}
                    </p>
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handlePlaceBid();
                  }}
                  className="space-y-4"
                >

                  <Input
                    type="number"
                    label="Jumlah Penawaran"
                    value={bidAmount}
                    onChange={(e) => {
                      setBidAmount(e.target.value);
                      setBidError(null);
                    }}
                    placeholder={formatCurrency(auction.current_price + auction.min_increment)}
                    error={bidError || undefined}
                    fullWidth
                    disabled={!isAuctionFeatureEnabled}
                  />

                  <p className="text-sm text-gray-500">
                    Minimal bid: {formatCurrency(auction.current_price + auction.min_increment)}
                  </p>

                  {userBid && (
                    <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                      <p className="text-sm text-green-600">Penawaran Anda saat ini:</p>
                      <p className="text-lg font-bold text-green-700">
                        {formatCurrency(userBid.bid_amount)}
                      </p>
                    </div>
                  )}

                  <Button
                    type="submit"
                    isLoading={placingBid}
                    disabled={placingBid || !isAuctionFeatureEnabled || !bidAmount || parseFloat(bidAmount) < (auction.current_price + auction.min_increment)}
                    fullWidth
                    variant="primary"
                    size="lg"
                    className='!bg-green-600'
                  >
                    {placingBid ? 'Menempatkan Bid...' : 'Tempatkan Bid'}
                  </Button>
                </form>
              </div>
            )}

            {/* Seller Controls */}
            {isAuctionSeller && (
              <div className="bg-white rounded-lg shadow-sm p-6">
                <h3 className="text-lg font-bold text-gray-900 mb-4">Kontrol Penjual</h3>

                {!isAuctionFeatureEnabled && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
                    <p className="text-red-700 text-sm font-medium">
                      {auctionDisabledReason || 'Fitur auction telah dinonaktifkan oleh admin. Anda tidak dapat mengelola lelang.'}
                    </p>
                  </div>
                )}

                <div className="space-y-3">
                  {auction.status === 'scheduled' && (
                    <Button
                      onClick={handleCancelAuction}
                      isLoading={actionLoading}
                      disabled={actionLoading || !isAuctionFeatureEnabled}
                      fullWidth
                      variant="danger"
                    >
                      Batalkan Lelang
                    </Button>
                  )}

                  {auction.status === 'active' && (
                    <Button
                      onClick={handleCancelAuction}
                      isLoading={actionLoading}
                      disabled={actionLoading || !isAuctionFeatureEnabled}
                      fullWidth
                      variant="danger"
                    >
                      Batalkan Lelang {auction.total_bids > 0 ? '(Refund Semua Bid)' : ''}
                    </Button>
                  )}

                  {(auction.status === 'ended' || auction.status === 'cancelled') && (
                    <p className="text-sm text-gray-500 text-center">
                      Lelang telah {auction.status === 'ended' ? 'berakhir' : 'dibatalkan'}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Info for non-buyers on active auctions */}
            {!isBuyer && auction.status === 'active' && !isAuctionSeller && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
                <p className="text-sm text-yellow-800">
                  Hanya pembeli yang dapat menempatkan penawaran pada lelang ini.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
      </div>
    </>
  );
}