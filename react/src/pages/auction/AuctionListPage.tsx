import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { auctionService, auctionWebSocket } from '@/services/auctionService';
import { AuctionWithDetails } from '@/types/auction';
import { useAuth } from '@/contexts/AuthContext';
import Button from '@/components/common/Button';
import Input from '@/components/common/Input';
import { notificationService } from '@/services/notificationService';

export const AuctionListPage: React.FC = () => {
  const navigate = useNavigate();
  const { authState } = useAuth();
  const user = authState.user;
  const isSeller = user && 'role' in user && user.role === 'seller';

  // State
  const [activeTab, setActiveTab] = useState<'active' | 'scheduled'>('active');
  const [auctions, setAuctions] = useState<AuctionWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Feature flag state
  const [isAuctionFeatureEnabled, setIsAuctionFeatureEnabled] = useState(true);
  const [auctionDisabledReason, setAuctionDisabledReason] = useState<string | null>(null);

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
    if (user) {
      checkFeatureFlags();
    }
  }, [user]);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1); // Reset to page 1 when search changes
    }, 500);

    return () => clearTimeout(timer);
  }, [search]);

  // Fetch auctions
  const fetchAuctions = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await auctionService.getAuctions({
        page,
        limit: 12,
        search: debouncedSearch,
        status: activeTab,
      });

      setAuctions(response.auctions);
      setTotalPages(response.pagination.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load auctions');
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, activeTab]);

  useEffect(() => {
    fetchAuctions();
  }, [fetchAuctions]);

  // Update current time every second for countdown
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // WebSocket connection for real-time updates
  useEffect(() => {
    const connectAndSubscribe = async () => {
      try {
        await auctionWebSocket.connect();

        // Only subscribe to ACTIVE auctions (not scheduled ones)
        const activeAuctions = auctions.filter((a) => a.status === 'active');
        activeAuctions.forEach((auction) => {
          auctionWebSocket.subscribeToAuction(auction.auction_id);
        });
      } catch (error) {
        // Silently handle WebSocket connection error
        console.log('WebSocket connection failed, real-time updates disabled');
      }
    };

    connectAndSubscribe();

    // Handle auction activated (scheduled -> active)
    const handleAuctionActivated = () => {
      // Refresh auction list
      fetchAuctions();
    };

    // Handle auction ended
    const handleAuctionEnded = (data: unknown) => {
      const typedData = data as { auctionId: number };
      // Remove ended auction from list or refresh
      setAuctions((prev) => prev.filter((a) => a.auction_id !== typedData.auctionId));
    };

    // Handle new bid (update current price)
    const handleNewBid = (data: unknown) => {
      const typedData = data as { auctionId: number; data: { current_price: number; bid_time: string } };
      setAuctions((prev) =>
        prev.map((auction) =>
          auction.auction_id === typedData.auctionId
            ? {
                ...auction,
                current_price: typedData.data.current_price,
                total_bids: auction.total_bids + 1,
                last_bid_time: typedData.data.bid_time,
              }
            : auction
        )
      );
    };

    auctionWebSocket.on('auction_activated', handleAuctionActivated);
    auctionWebSocket.on('auction_ended', handleAuctionEnded);
    auctionWebSocket.on('new_bid', handleNewBid);

    return () => {
      // Unsubscribe from all auctions
      auctions.forEach((auction) => {
        auctionWebSocket.unsubscribeFromAuction(auction.auction_id);
      });

      auctionWebSocket.off('auction_activated', handleAuctionActivated);
      auctionWebSocket.off('auction_ended', handleAuctionEnded);
      auctionWebSocket.off('new_bid', handleNewBid);
    };
  }, [auctions, fetchAuctions]);

  // Calculate countdown for active auctions
  const getCountdown = (auction: AuctionWithDetails): string => {
    if (auction.status === 'active' && auction.end_time) {
      const endTime = new Date(auction.end_time);
      const diff = endTime.getTime() - currentTime.getTime();

      if (diff <= 0) {
        return 'Ending...';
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
    }
    return '';
  };

  // Calculate time until start for scheduled auctions
  const getTimeUntilStart = (auction: AuctionWithDetails): string => {
    if (auction.status === 'scheduled') {
      const startTime = new Date(auction.start_time);
      const diff = startTime.getTime() - currentTime.getTime();

      if (diff <= 0) {
        return 'Starting soon...';
      }

      const seconds = Math.floor(diff / 1000);
      const minutes = Math.floor(seconds / 60);
      const hours = Math.floor(minutes / 60);
      const days = Math.floor(hours / 24);

      if (days > 0) {
        return `Starts in ${days}d ${hours % 24}h`;
      } else if (hours > 0) {
        return `Starts in ${hours}h ${minutes % 60}m`;
      } else if (minutes > 0) {
        return `Starts in ${minutes}m ${seconds % 60}s`;
      } else {
        return `Starts in ${seconds}s`;
      }
    }
    return '';
  };

  // Format currency
  const formatCurrency = (amount: number): string => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8 flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Auctions</h1>
          </div>
          {isSeller && (
            <Button
              onClick={() => {
                if (!isAuctionFeatureEnabled) {
                  alert(auctionDisabledReason || 'Fitur auction telah dinonaktifkan oleh admin');
                  return;
                }
                navigate('/auction/create');
              }}
              variant="primary"
              className='!bg-green-500'
              disabled={!isAuctionFeatureEnabled}
            >
              Buat Lelang Baru
            </Button>
          )}
        </div>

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
                  {auctionDisabledReason || 'Fitur auction telah dinonaktifkan oleh admin. Anda tidak dapat membuat lelang baru atau melakukan bid.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          {/* Tabs */}
          <div className="flex space-x-4 mb-6 border-b">
            <button
              onClick={() => {
                setActiveTab('active');
                setPage(1);
              }}
              className={`pb-4 px-4 font-medium transition-colors ${
                activeTab === 'active'
                  ? 'border-b-2 border-green-600 text-green-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Lelang Aktif
            </button>
            <button
              onClick={() => {
                setActiveTab('scheduled');
                setPage(1);
              }}
              className={`pb-4 px-4 font-medium transition-colors ${
                activeTab === 'scheduled'
                  ? 'border-b-2 border-green-600 text-green-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Lelang Akan Datang
            </button>
          </div>

          {/* Search */}
          <div className="max-w-md">
            <Input
              type="text"
              placeholder="Cari produk atau toko..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full"
            />
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Memuat lelang...</p>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <p className="text-red-800">{error}</p>
            <Button onClick={fetchAuctions} className="mt-2" variant="secondary">
              Coba Lagi
            </Button>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && auctions.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-600 text-lg">
              {debouncedSearch
                ? 'Tidak ada lelang yang sesuai dengan pencarian'
                : `Tidak ada lelang ${activeTab === 'active' ? 'aktif' : 'yang akan datang'}`}
            </p>
          </div>
        )}

        {/* Auction Grid */}
        {!loading && !error && auctions.length > 0 && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {auctions.map((auction) => (
                <div
                  key={auction.auction_id}
                  className={`bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow cursor-pointer overflow-hidden ${!isAuctionFeatureEnabled ? 'opacity-60' : ''}`}
                  onClick={() => {
                    if (!isAuctionFeatureEnabled) {
                      alert(auctionDisabledReason || 'Fitur auction telah dinonaktifkan oleh admin');
                      return;
                    }
                    navigate(`/auction/${auction.auction_id}`);
                  }}
                >
                  {/* Image */}
                  <div className="relative h-48 bg-gray-200">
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
                        <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                      </div>
                    )}
                    <div className="absolute top-2 right-2">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-medium ${
                          auction.status === 'active'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-green-50 text-green-700 border border-green-200'
                        }`}
                      >
                        {auction.status === 'active' ? 'AKTIF' : 'AKAN DATANG'}
                      </span>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="p-4">
                    <h3 className="font-semibold text-gray-900 mb-1 line-clamp-2">
                      {auction.product_name}
                    </h3>
                    <p className="text-sm text-gray-600 mb-3">{auction.store_name}</p>

                    {/* Price */}
                    <div className="mb-3">
                      <p className="text-xs text-gray-500">
                        {auction.total_bids > 0 ? 'Tawaran Tertinggi' : 'Harga Awal'}
                      </p>
                      <p className="text-xl font-bold text-green-600">
                        {formatCurrency(auction.current_price)}
                      </p>
                    </div>

                    {/* Countdown */}
                    {auction.status === 'active' && (
                      <div className="bg-green-50 border border-green-200 rounded-lg p-2 mb-3">
                        <p className="text-xs text-green-600 font-medium">Berakhir dalam:</p>
                        <p className="text-lg font-bold text-green-700">
                          {getCountdown(auction)}
                        </p>
                      </div>
                    )}

                    {auction.status === 'scheduled' && (
                      <div className="bg-green-50 border border-green-200 rounded-lg p-2 mb-3">
                        <p className="text-xs text-green-600 font-medium">
                          Dimulai dalam: {getTimeUntilStart(auction)}
                        </p>
                      </div>
                    )}

                    {/* Stats */}
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>{auction.total_bids} penawaran</span>
                      <span>{auction.unique_bidders} peserta</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex justify-center items-center space-x-2 mt-8">
                <Button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  variant="secondary"
                >
                  Previous
                </Button>

                <span className="text-gray-600">
                  Page {page} of {totalPages}
                </span>

                <Button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  variant="secondary"
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
