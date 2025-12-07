import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { auctionService, auctionWebSocket } from '@/services/auctionService';
import { AuctionDetail, BidWithBidder } from '@/types/auction';
import Button from '@/components/common/Button';
import Input from '@/components/common/Input';

/**
 * Auction Detail Page
 * Displays detailed auction information with real-time updates
 * Features:
 * - Product information with image gallery
 * - Real-time countdown timer
 * - Bid placement for buyers
 * - Bid history with real-time updates
 * - Seller controls (cancel/stop auction)
 * - Different views based on auction status
 */
export const AuctionDetailPage: React.FC = () => {
  const { auctionId } = useParams<{ auctionId: string }>();
  const navigate = useNavigate();

  // State
  const [auctionDetail, setAuctionDetail] = useState<AuctionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [bidAmount, setBidAmount] = useState('');
  const [bidError, setBidError] = useState<string | null>(null);
  const [placingBid, setPlacingBid] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // User data from localStorage (PHP session)
  const getUserData = () => {
    const userDataStr = localStorage.getItem('userData');
    if (userDataStr) {
      try {
        return JSON.parse(userDataStr);
      } catch (e) {
        return null;
      }
    }
    return null;
  };

  const userData = getUserData();
  const userId = userData?.user_id;
  const userRole = userData?.role;
  const isBuyer = userRole === 'buyer';
  const isSeller = userRole === 'seller';

  // Fetch auction detail
  const fetchAuctionDetail = useCallback(async () => {
    if (!auctionId) return;

    try {
      setLoading(true);
      setError(null);

      const response = await auctionService.getAuctionDetail(parseInt(auctionId));
      setAuctionDetail(response);

      // Set suggested bid amount
      if (response.auction.status === 'active') {
        const suggestedBid = response.auction.current_price + response.auction.min_increment;
        setBidAmount(suggestedBid.toString());
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load auction details');
      console.error('Error fetching auction details:', err);
    } finally {
      setLoading(false);
    }
  }, [auctionId]);

  useEffect(() => {
    fetchAuctionDetail();
  }, [fetchAuctionDetail]);

  // Update current time every second for countdown
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // WebSocket connection for real-time updates
  useEffect(() => {
    if (!auctionId) return;

    // Connect to WebSocket
    auctionWebSocket.connect().catch((err) => {
      console.error('WebSocket connection failed:', err);
    });

    // Subscribe to this auction
    auctionWebSocket.subscribeToAuction(parseInt(auctionId));

    // Handle new bid
    const handleNewBid = (data: any) => {
      if (data.auctionId === parseInt(auctionId!)) {
        setAuctionDetail((prev) => {
          if (!prev) return prev;

          // Update auction current price and countdown
          const updatedAuction = {
            ...prev.auction,
            current_price: data.data.current_price,
            total_bids: prev.auction.total_bids + 1,
            last_bid_time: data.data.bid_time,
          };

          // Add new bid to history at the top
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

          // Update user's bid if current user placed the bid
          const updatedUserBid =
            data.data.bidder_id === userId ? newBid : prev.userBid;

          // Update suggested bid amount
          const suggestedBid = data.data.current_price + prev.auction.min_increment;
          setBidAmount(suggestedBid.toString());

          return {
            auction: updatedAuction,
            bidHistory: updatedBidHistory,
            userBid: updatedUserBid,
          };
        });
      }
    };

    // Handle auction ended
    const handleAuctionEnded = (data: any) => {
      if (data.auctionId === parseInt(auctionId!)) {
        // Refresh auction detail to get final status
        fetchAuctionDetail();
      }
    };

    // Handle auction activated
    const handleAuctionActivated = (data: any) => {
      if (data.auctionId === parseInt(auctionId!)) {
        // Refresh auction detail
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
  }, [auctionId, userId, fetchAuctionDetail]);

  // Calculate countdown for active auctions
  const getCountdown = (): string => {
    if (!auctionDetail || auctionDetail.auction.status !== 'active' || !auctionDetail.auction.end_time) {
      return '';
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

  // Calculate time until start for scheduled auctions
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

  // Format currency
  const formatCurrency = (amount: number): string => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  // Format date
  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Handle place bid
  const handlePlaceBid = async () => {
    if (!auctionDetail || !auctionId) return;

    setBidError(null);
    const amount = parseFloat(bidAmount);

    // Validate bid amount
    if (isNaN(amount) || amount <= 0) {
      setBidError('Jumlah bid tidak valid');
      return;
    }

    const minBid = auctionDetail.auction.current_price + auctionDetail.auction.min_increment;
    if (amount < minBid) {
      setBidError(`Bid minimal adalah ${formatCurrency(minBid)}`);
      return;
    }

    try {
      setPlacingBid(true);
      await auctionService.placeBid(parseInt(auctionId), amount);

      // Success - bid will be updated via WebSocket
      setBidError(null);
    } catch (err: any) {
      setBidError(err.message || 'Gagal menempatkan bid');
      console.error('Error placing bid:', err);
    } finally {
      setPlacingBid(false);
    }
  };

  // Handle cancel auction
  const handleCancelAuction = async () => {
    if (!auctionId || !auctionDetail) return;

    if (!confirm('Apakah Anda yakin ingin membatalkan lelang ini?')) {
      return;
    }

    try {
      setActionLoading(true);
      await auctionService.cancelAuction(parseInt(auctionId));

      // Refresh to get updated status
      await fetchAuctionDetail();
    } catch (err: any) {
      alert(err.message || 'Gagal membatalkan lelang');
      console.error('Error cancelling auction:', err);
    } finally {
      setActionLoading(false);
    }
  };

  // Handle stop auction
  const handleStopAuction = async () => {
    if (!auctionId || !auctionDetail) return;

    if (!confirm('Apakah Anda yakin ingin menghentikan lelang ini?')) {
      return;
    }

    try {
      setActionLoading(true);
      await auctionService.stopAuction(parseInt(auctionId));

      // Refresh to get updated status
      await fetchAuctionDetail();
    } catch (err: any) {
      alert(err.message || 'Gagal menghentikan lelang');
      console.error('Error stopping auction:', err);
    } finally {
      setActionLoading(false);
    }
  };

  // Check if user is the seller of this auction
  const isAuctionSeller = isSeller && auctionDetail && auctionDetail.auction.store_id === userData?.store_id;

  // Loading state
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

  // Error state
  if (error || !auctionDetail) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 text-lg mb-4">{error || 'Lelang tidak ditemukan'}</p>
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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column - Product Info */}
          <div className="lg:col-span-2 space-y-6">
            {/* Product Image */}
            <div className="bg-white rounded-lg shadow-sm overflow-hidden">
              <div className="relative h-96 bg-gray-200">
                <img
                  src={auction.main_image_path || '/placeholder.png'}
                  alt={auction.product_name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-4 right-4">
                  <span
                    className={`px-4 py-2 rounded-full text-sm font-semibold ${
                      auction.status === 'active'
                        ? 'bg-green-100 text-green-800'
                        : auction.status === 'scheduled'
                        ? 'bg-blue-100 text-blue-800'
                        : auction.status === 'ended'
                        ? 'bg-gray-100 text-gray-800'
                        : 'bg-red-100 text-red-800'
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

            {/* Product Details */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h1 className="text-3xl font-bold text-gray-900 mb-4">{auction.product_name}</h1>

              <div className="mb-4">
                <p className="text-sm text-gray-500">Toko</p>
                <p className="text-lg font-medium text-gray-900">{auction.store_name}</p>
              </div>

              <div className="mb-4">
                <p className="text-sm text-gray-500">Deskripsi</p>
                <p className="text-gray-700 whitespace-pre-line">{auction.product_description}</p>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-4 border-t">
                <div>
                  <p className="text-sm text-gray-500">Kuantitas</p>
                  <p className="text-lg font-medium text-gray-900">{auction.quantity} unit</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Total Penawaran</p>
                  <p className="text-lg font-medium text-gray-900">{auction.total_bids} bid</p>
                </div>
              </div>
            </div>

            {/* Bid History */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-4">Riwayat Penawaran</h2>

              {bidHistory.length === 0 ? (
                <p className="text-gray-500 text-center py-8">Belum ada penawaran</p>
              ) : (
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
                      {bidHistory.map((bid, index) => (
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

                {auction.status === 'active' && countdown && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                    <p className="text-sm text-red-600 font-medium mb-1">Berakhir dalam:</p>
                    <p className="text-3xl font-bold text-red-700">{countdown}</p>
                  </div>
                )}

                {auction.status === 'scheduled' && timeUntilStart && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <p className="text-sm text-blue-600 font-medium mb-1">Dimulai dalam:</p>
                    <p className="text-2xl font-bold text-blue-700">{timeUntilStart}</p>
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

                <div className="space-y-4">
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
                  />

                  <p className="text-sm text-gray-500">
                    Minimal bid: {formatCurrency(auction.current_price + auction.min_increment)}
                  </p>

                  {userBid && (
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                      <p className="text-sm text-blue-600">Penawaran Anda saat ini:</p>
                      <p className="text-lg font-bold text-blue-700">
                        {formatCurrency(userBid.bid_amount)}
                      </p>
                    </div>
                  )}

                  <Button
                    onClick={handlePlaceBid}
                    isLoading={placingBid}
                    disabled={placingBid}
                    fullWidth
                    variant="primary"
                    size="lg"
                  >
                    {placingBid ? 'Menempatkan Bid...' : 'Tempatkan Bid'}
                  </Button>
                </div>
              </div>
            )}

            {/* Seller Controls */}
            {isAuctionSeller && (
              <div className="bg-white rounded-lg shadow-sm p-6">
                <h3 className="text-lg font-bold text-gray-900 mb-4">Kontrol Penjual</h3>

                <div className="space-y-3">
                  {auction.status === 'scheduled' && (
                    <Button
                      onClick={handleCancelAuction}
                      isLoading={actionLoading}
                      disabled={actionLoading}
                      fullWidth
                      variant="danger"
                    >
                      Batalkan Lelang
                    </Button>
                  )}

                  {auction.status === 'active' && auction.total_bids === 0 && (
                    <Button
                      onClick={handleCancelAuction}
                      isLoading={actionLoading}
                      disabled={actionLoading}
                      fullWidth
                      variant="danger"
                    >
                      Batalkan Lelang
                    </Button>
                  )}

                  {auction.status === 'active' && auction.total_bids > 0 && (
                    <Button
                      onClick={handleStopAuction}
                      isLoading={actionLoading}
                      disabled={actionLoading}
                      fullWidth
                      variant="danger"
                    >
                      Hentikan Lelang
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
  );
};
