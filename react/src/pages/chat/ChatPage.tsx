
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useChat } from '@/contexts/ChatContext';
import { formatRelativeTime, formatTime, truncateText } from '@/utils/format';
import { useAuth } from '@/contexts/AuthContext';
import { PhpUser } from '@/types/auth';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { nodeApi } from '@/services/nodeApi';
import { usePushNotification } from '@/hooks/usePushNotification';
import { phpApi } from '@/services/phpApi';
import { notificationService } from '@/services/notificationService';
import type { ChatRoom, ChatMessage } from '@/types/chat';
import DOMPurify from 'dompurify';

const requestNotificationPermission = async () => {
  if (!('Notification' in window)) {
    // eslint-disable-next-line no-console
    console.log('[Notification] Browser tidak support notifikasi');
    return false;
  }

  // eslint-disable-next-line no-console
  console.log('[Notification] Current permission:', Notification.permission);

  if (Notification.permission === 'granted') {
    // eslint-disable-next-line no-console
    console.log('[Notification] Permission already granted');
    return true;
  }

  if (Notification.permission !== 'denied') {
    // eslint-disable-next-line no-console
    console.log('[Notification] Requesting permission...');
    const permission = await Notification.requestPermission();
    // eslint-disable-next-line no-console
    console.log('[Notification] Permission result:', permission);
    return permission === 'granted';
  }

  // eslint-disable-next-line no-console
  console.log('[Notification] Permission denied by user');
  return false;
};

const ChatSkeleton = () => (
  <div className="p-5">
    {[1, 2, 3].map((i) => (
      <div key={i} className="flex mb-4 gap-3">
        <div className="w-10 h-10 rounded-full bg-gray-200 animate-pulse" />
        <div className="flex-1">
          <div className="w-3/5 h-4 bg-gray-200 mb-1.5 animate-pulse rounded" />
          <div className="w-2/5 h-3 bg-gray-200 animate-pulse rounded" />
        </div>
      </div>
    ))}
  </div>
);

const StoreSelectorModal = ({
  onSelectStore,
  onClose
}: {
  onSelectStore: (storeId: number, storeName: string) => void;
  onClose: () => void
}) => {
  const [stores, setStores] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const fetchStores = async () => {
      try {
        setLoading(true);
        const response = await phpApi.getStores(searchQuery, 1, 100);
        setStores(response.stores || []);
      } catch (error) {
        console.error('Failed to fetch stores:', error);
      } finally {
        setLoading(false);
      }
    };

    const timer = setTimeout(() => {
      fetchStores();
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col">
        <div className="p-4 border-b">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-lg font-semibold">Pilih Toko</h3>
            <button
              onClick={onClose}
              className="text-gray-500 hover:text-gray-700 text-2xl leading-none"
            >
              ×
            </button>
          </div>
          <input
            type="text"
            placeholder="Cari toko..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full py-2 px-3 rounded-lg border border-gray-200 bg-gray-50 text-sm focus:outline-none focus:ring-2 focus:ring-green-100 focus:border-green-300"
          />
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="text-center py-8">Loading...</div>
          ) : stores.length === 0 ? (
            <div className="text-center py-8 text-gray-500">Tidak ada toko tersedia</div>
          ) : (
            <div className="space-y-2">
              {stores.map((store) => (
                <div
                  key={store.store_id}
                  onClick={() => {
                    onSelectStore(store.store_id, store.store_name);
                    onClose();
                  }}
                  className="border rounded-lg p-4 cursor-pointer hover:border-green-500 hover:bg-green-50 transition-all flex items-center gap-3"
                >
                  {store.store_logo_path ? (
                    <div
                      className="w-12 h-12 rounded-full bg-gray-200 bg-cover bg-center flex-shrink-0"
                      style={{ backgroundImage: `url('http://localhost${store.store_logo_path}')` }}
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
                      {store.store_name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="flex-1">
                    <div className="font-semibold text-gray-800">{store.store_name}</div>
                    <div className="text-sm text-gray-500">{store.user_name}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const ProductSelectorModal = ({
  activeRoom,
  onSelectProduct,
  onClose
}: {
  activeRoom: ChatRoom | null;
  onSelectProduct: (product: any) => void;
  onClose: () => void
}) => {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { authState } = useAuth();
  const user = authState.user as PhpUser | null;

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setLoading(true);

        let storeId: number | undefined;

        if (user?.role === 'seller') {
          storeId = user.storeId;
        } else if (user?.role === 'buyer' && activeRoom) {
          storeId = activeRoom.storeId;
        }

        if (!storeId) {
          setProducts([]);
          return;
        }

        const response = await phpApi.getProductsByStore(storeId, '', 1, 100);
        setProducts(response.products || []);
      } catch (error) {
        console.error('Failed to fetch products:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, [user, activeRoom]);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col">
        <div className="p-4 border-b flex justify-between items-center">
          <h3 className="text-lg font-semibold">Pilih Produk</h3>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 text-2xl leading-none"
          >
            ×
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="text-center py-8">Loading...</div>
          ) : products.length === 0 ? (
            <div className="text-center py-8 text-gray-500">Tidak ada produk tersedia</div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {products.map((product) => (
                <div
                  key={product.product_id}
                  onClick={() => onSelectProduct(product)}
                  className="border rounded-lg p-3 cursor-pointer hover:border-green-500 hover:shadow-md transition-all"
                >
                  {product.main_image_path && (
                    <img
                      src={`http://localhost${product.main_image_path}`}
                      alt={product.product_name}
                      className="w-full h-32 object-cover rounded-md mb-2"
                    />
                  )}
                  <div className="font-semibold text-sm text-gray-800 mb-1 line-clamp-2">
                    {product.product_name}
                  </div>
                  <div className="text-green-600 font-bold text-sm">
                    Rp {product.price?.toLocaleString('id-ID')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const MessageBubble = ({ msg, isMe }: { msg: ChatMessage; isMe: boolean }) => {
  const renderContent = () => {
    if (msg.type === 'image') {
      const imageUrl = msg.content.startsWith('http')
        ? msg.content
        : `http://localhost:8000${msg.content}`;
      return (
        <div className="max-w-[300px]">
          <img
            src={imageUrl}
            alt="Attached image"
            className="rounded-lg w-full h-auto cursor-pointer hover:opacity-90 transition-opacity"
            onClick={() => window.open(imageUrl, '_blank')}
          />
        </div>
      );
    }

    if (msg.type === 'item_preview') {
      try {
        const productData = JSON.parse(msg.content);
        return (
          <div className="border rounded-lg p-3 bg-white max-w-[280px]">
            {productData.image_path && (
              <img
                src={`http://localhost${productData.image_path}`}
                alt={productData.product_name}
                className="w-full h-32 object-cover rounded-md mb-2"
              />
            )}
            <div className="font-semibold text-sm text-gray-800 mb-1">
              {productData.product_name}
            </div>
            <div className="text-green-600 font-bold text-sm mb-2">
              Rp {productData.price?.toLocaleString('id-ID')}
            </div>
            <button
              onClick={() => window.open(`http://localhost/pages/buyer/detailproduk.php?id=${productData.product_id}`, '_blank')}
              className="w-full bg-green-500 hover:bg-green-600 text-white text-sm font-medium py-2 px-3 rounded-md transition-colors"
            >
              Lihat Produk
            </button>
          </div>
        );
      } catch {
        return <div className="text-sm text-gray-500">Invalid product data</div>;
      }
    }

    const sanitizedContent = DOMPurify.sanitize(msg.content, {
      ALLOWED_TAGS: [],
      ALLOWED_ATTR: []
    });
    return (
      <div
        className="text-sm leading-snug whitespace-pre-wrap"
        dangerouslySetInnerHTML={{ __html: sanitizedContent }}
      />
    );
  };

  return (
    <div className={`flex mb-2 ${isMe ? 'justify-end pl-12' : 'justify-start pr-12'}`}>
      <div
        className={`relative min-w-[80px] p-2.5 px-3.5 shadow-sm ${
          isMe
            ? 'bg-blue-50 text-gray-800 rounded-t-xl rounded-bl-xl'
            : 'bg-gray-100 text-gray-800 rounded-t-xl rounded-br-xl'
        }`}
      >
        {renderContent()}
        <div className="flex justify-end items-center mt-1 gap-1">
          <span className="text-[10px] text-gray-400">{formatTime(msg.timestamp)}</span>
          {isMe && (
            <span className={`text-xs ${msg.isRead ? 'text-green-500' : 'text-gray-300'}`}>
              {msg.isRead ? '✓✓' : '✓'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

const ChatPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { authState } = useAuth();
  const user = authState.user as PhpUser | null;
  const { subscribe: subscribeToNotifications } = usePushNotification();

  const {
    state,
    loadRooms,
    setActiveRoom,
    sendMessage,
    connect,
    loadMoreMessages,
    sendTyping,
    typingUsers,
    markAsRead,
  } = useChat();

  const { rooms, activeRoom, messages, isLoading, isConnected } = state;

  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
  const [inputText, setInputText] = useState('');
  const [showMobileChat, setShowMobileChat] = useState(false);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const [paramsProcessed, setParamsProcessed] = useState(false);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [showProductSelector, setShowProductSelector] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<any | null>(null);
  const [showStoreSelector, setShowStoreSelector] = useState(false);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  const [isChatFeatureEnabled, setIsChatFeatureEnabled] = useState(true);
  const [chatDisabledReason, setChatDisabledReason] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const checkFeatureFlags = async () => {
      try {
        console.log('[ChatPage] Fetching feature flags for user:', user?.id);
        const features = await notificationService.getFeatureAccess();
        console.log('[ChatPage] Feature flags received:', features);
        console.log('[ChatPage] Chat feature enabled:', features.chatEnabled);
        setIsChatFeatureEnabled(features.chatEnabled);
        setChatDisabledReason(features.chatReason);
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error('[ChatPage] Failed to check feature flags:', error);
        setIsChatFeatureEnabled(true);
        setChatDisabledReason(null);
      }
    };
    if (user) {
      checkFeatureFlags();
    }
  }, [user]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    const storeId = searchParams.get('store_id');
    if (storeId) {
      setParamsProcessed(false);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!user || authState.isLoading) return;

    // eslint-disable-next-line no-console
    console.log('[ChatPage] Initializing chat connection for user:', user);
    
    requestNotificationPermission().then(granted => {
      if (granted) {
        // eslint-disable-next-line no-console
        console.log('Push notification permission granted');
      }
    });
    
    connect();
    loadRooms();
    
    subscribeToNotifications().catch((err) => {
      console.error('[ChatPage] Failed to subscribe to notifications:', err);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, authState.isLoading]);

  useEffect(() => {
    const storeId = searchParams.get('store_id');
    const productId = searchParams.get('product_id');

    if (!storeId || paramsProcessed) {
      return;
    }

    if (!user || user.role !== 'buyer' || isCreatingRoom || authState.isLoading) {
      return;
    }

    setParamsProcessed(true);

    const existingRoom = rooms.find(r => r.storeId === parseInt(storeId));

    if (existingRoom) {
      setActiveRoom(existingRoom);
      setShowMobileChat(true);
      navigate('/chat', { replace: true });
    } else if (!isLoading) {
      setIsCreatingRoom(true);
      createChatRoom(parseInt(storeId), productId ? parseInt(productId) : undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, searchParams, rooms.length, isCreatingRoom, isLoading, paramsProcessed, authState.isLoading]);

  const createChatRoom = async (storeId: number, productId?: number) => {
    try {
      const newRoom = await nodeApi.createChatRoom(storeId, productId);

      await loadRooms();

      setActiveRoom(newRoom);
      setShowMobileChat(true);
      setIsCreatingRoom(false);

      navigate('/chat', { replace: true });
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Failed to create chat room:', error);
      setIsCreatingRoom(false);

      navigate('/chat', { replace: true });
    }
  };

  const handleSelectStore = async (storeId: number, storeName: string) => {
    const existingRoom = rooms.find(r => r.storeId === storeId);
    if (existingRoom) {
      setActiveRoom(existingRoom);
      setShowMobileChat(true);
    } else {
      setIsCreatingRoom(true);
      await createChatRoom(storeId);
    }
  }; 

  const filteredRooms = useMemo(() => {
    let result = rooms;
    if (debouncedSearchTerm && user) {
      result = rooms.filter((r) => {
        if (user.role === 'buyer') {
          return r.sellerName.toLowerCase().includes(debouncedSearchTerm.toLowerCase());
        } else {
          return r.buyerName.toLowerCase().includes(debouncedSearchTerm.toLowerCase());
        }
      });
    }
    return result.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }, [rooms, debouncedSearchTerm, user]);

  const currentMessages = activeRoom ? messages[activeRoom.id] || [] : [];

  useEffect(() => {
    if (isHistoryLoading) return;

    if (isInitialLoad && currentMessages.length > 0) {
      setTimeout(() => {
        if (chatContainerRef.current) {
          chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
        }
        setIsInitialLoad(false);
      }, 100);
    } else if (!isInitialLoad) {
      const container = chatContainerRef.current;
      if (container) {
        const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 200;
        if (isNearBottom) {
          messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
      }
    }
  }, [currentMessages.length, activeRoom?.id, typingUsers, isHistoryLoading, isInitialLoad]);

  useEffect(() => {
    setIsInitialLoad(true);
  }, [activeRoom?.id]);

  useEffect(() => {
    if (!activeRoom || !user) return;

    const unreadMessages = currentMessages.filter(
      msg => !msg.isRead && String(msg.senderId) !== String(user.id)
    );

    if (unreadMessages.length > 0) {
      // eslint-disable-next-line no-console
      console.log('[ChatPage] Marking messages as read:', unreadMessages.map(m => m.id));
      unreadMessages.forEach(msg => {
        markAsRead(activeRoom.id, msg.id);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRoom?.id, user?.id, currentMessages.length]);

  const handleScroll = async (e: React.UIEvent<HTMLDivElement>) => {
    const container = e.currentTarget;
    const { scrollTop, scrollHeight, clientHeight } = container;

    if (scrollTop < 50 && activeRoom && !isHistoryLoading && currentMessages.length >= 50) {
      const previousScrollHeight = scrollHeight;
      const previousScrollTop = scrollTop;

      setIsHistoryLoading(true);
      await loadMoreMessages(activeRoom.id, currentMessages.length);
      setIsHistoryLoading(false);

      setTimeout(() => {
        if (container) {
          const newScrollHeight = container.scrollHeight;
          const scrollDiff = newScrollHeight - previousScrollHeight;
          container.scrollTop = previousScrollTop + scrollDiff;
        }
      }, 50);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputText(e.target.value);
    if (activeRoom) {
      if (!typingTimeoutRef.current) {
        sendTyping(activeRoom.id);
        typingTimeoutRef.current = setTimeout(() => {
          typingTimeoutRef.current = null;
        }, 2000);
      }
    }
  };

  const onSelectRoom = (room: ChatRoom) => {
      setActiveRoom(room);
      setShowMobileChat(true);
  }

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
      setSelectedImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveImage = () => {
    setSelectedImage(null);
    setImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSendMessage = async () => {
    if (!activeRoom) return;

    if (!isChatFeatureEnabled) {
      alert(chatDisabledReason || 'Fitur chat telah dinonaktifkan oleh admin');
      return;
    }

    try {
      if (inputText.trim()) {
        sendMessage(activeRoom.id, inputText.trim());
      }

      if (selectedImage) {
        await nodeApi.uploadChatImage(activeRoom.id, selectedImage);
        handleRemoveImage();
      }

      if (selectedProduct) {
        const productData = JSON.stringify({
          product_id: selectedProduct.product_id,
          product_name: selectedProduct.product_name,
          price: selectedProduct.price,
          image_path: selectedProduct.main_image_path || selectedProduct.image_path
        });
        sendMessage(activeRoom.id, productData, 'item_preview' as any);
        setSelectedProduct(null);
      }

      setInputText('');
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  };

  return (
    <div className="flex h-screen bg-white font-sans overflow-hidden">
      {showStoreSelector && (
        <StoreSelectorModal
          onSelectStore={handleSelectStore}
          onClose={() => setShowStoreSelector(false)}
        />
      )}

      {showProductSelector && (
        <ProductSelectorModal
          activeRoom={activeRoom}
          onSelectProduct={(product) => {
            setSelectedProduct(product);
            setShowProductSelector(false);
          }}
          onClose={() => setShowProductSelector(false)}
        />
      )}

      <div 
        className={`
            w-full md:w-[350px] flex-col bg-white border-r border-gray-200 
            ${showMobileChat ? 'hidden md:flex' : 'flex'}
        `}
      >
        <div className="p-4 mt-8 border-b border-gray-100">
          <div className="flex justify-between items-center mb-4">
            <h2 className="m-0 text-xl font-semibold text-gray-800">Chat</h2>
            <div className="flex items-center gap-2">
              {user?.role === 'buyer' && (
                <button
                  onClick={() => setShowStoreSelector(true)}
                  className="bg-green-500 hover:bg-green-600 text-white text-xs font-medium px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Chat Baru
                </button>
              )}
              <span
                className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                  isConnected ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                }`}
              >
                {isConnected ? '● Online' : '○ Offline'}
              </span>
            </div>
          </div>
          <div className="relative">
            <input
              placeholder="Cari chat..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full py-2.5 px-3 rounded-lg border border-gray-200 bg-gray-50 text-sm focus:outline-none focus:ring-2 focus:ring-green-100 focus:border-green-300 transition-all"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <ChatSkeleton />
          ) : filteredRooms.length === 0 ? (
            <div className="p-10 text-center">
              <svg className="w-16 h-16 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              <p className="text-gray-400 mb-4">Belum ada percakapan</p>
              {user?.role === 'buyer' && (
                <button
                  onClick={() => setShowStoreSelector(true)}
                  className="bg-green-500 hover:bg-green-600 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors inline-flex items-center gap-2"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Mulai Chat
                </button>
              )}
            </div>
          ) : (
            filteredRooms.map((room) => {
              const isActive = activeRoom?.id === room.id;
              const unread = room.unreadCount || 0;
              const partnerName = user?.role === 'buyer' ? room.sellerName : room.buyerName;
              const partnerImage = room.partnerImagePath
                ? `http://localhost${room.partnerImagePath}`
                : null; 

              return (
                <div
                  key={room.id}
                  onClick={() => onSelectRoom(room)}
                  className={`
                    flex p-4 cursor-pointer border-b border-gray-50 transition-colors hover:bg-gray-50
                    ${isActive ? 'bg-green-50/60' : 'bg-white'}
                  `}
                >
                  <div className="mr-3">
                    {partnerImage ? (
                      <div
                        className="w-12 h-12 rounded-full bg-gray-200 bg-cover bg-center"
                        style={{ backgroundImage: `url('${partnerImage}')` }}
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center text-white font-bold text-lg">
                        {partnerName.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 overflow-hidden">
                    <div className="flex justify-between mb-1">
                      <span className="font-semibold text-[15px] text-gray-900 truncate pr-2">
                        {partnerName}
                      </span>
                      <span className={`text-[11px] whitespace-nowrap ${unread > 0 ? 'text-green-500 font-medium' : 'text-gray-400'}`}>
                        {room.lastMessage?.timestamp
                          ? formatRelativeTime(room.lastMessage?.timestamp)
                          : ''}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <div className={`text-[13px] max-w-[85%] ${unread > 0 ? 'text-gray-800 font-medium' : 'text-gray-500'}`}>
                        {room.lastMessage?.type === 'image' ? '📷 Gambar' :
                         room.lastMessage?.type === 'item_preview' ? '📦 Produk' :
                         room.lastMessage?.content ? truncateText(room.lastMessage.content, 50) : 'Belum ada pesan'}
                      </div>
                      {unread > 0 && (
                        <div className="flex items-center justify-center min-w-[18px] h-[18px] px-1 bg-red-500 text-white text-[10px] font-bold rounded-full">
                          {unread}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Main Panel */}
      <div 
        className={`
            flex-1 flex-col bg-white 
            ${showMobileChat ? 'flex' : 'hidden md:flex'}
        `}
      >
        {activeRoom ? (
          <>
            {/* Chat Header */}
            <div className="h-[60px] px-4 border-b border-gray-200 flex items-center justify-between bg-white z-10">
              <div className="flex items-center flex-1">
                <button
                  onClick={() => setShowMobileChat(false)}
                  className="mr-3 md:hidden p-2 -ml-2 text-gray-600 hover:bg-gray-100 rounded-full"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                  </svg>
                </button>

                {activeRoom.partnerImagePath ? (
                  <div
                    className="w-9 h-9 rounded-full bg-gray-200 bg-cover bg-center mr-3"
                    style={{ backgroundImage: `url('http://localhost${activeRoom.partnerImagePath}')` }}
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center text-white font-semibold mr-3">
                    {(user?.role === 'buyer' ? activeRoom.sellerName : activeRoom.buyerName).charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="font-bold text-gray-800 text-sm">
                    {user?.role === 'buyer' ? activeRoom.sellerName : activeRoom.buyerName}
                  </div>
                  {typingUsers[activeRoom.id] && isChatFeatureEnabled && (
                    <div className="text-[11px] text-green-500 italic animate-pulse">
                      {typingUsers[activeRoom.id]} sedang mengetik...
                    </div>
                  )}
                </div>
              </div>

              {/* Chat Status Indicator */}
              {!isChatFeatureEnabled && (
                <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-full px-3 py-1">
                  <svg className="w-4 h-4 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <span className="text-xs font-medium text-red-700">Chat Dinonaktifkan</span>
                </div>
              )}
            </div>

            {/* Chat Messages Area */}
            <div
              ref={chatContainerRef}
              onScroll={handleScroll}
              className="flex-1 overflow-y-auto p-4 flex flex-col bg-gray-50/50 relative"
            >
              {isHistoryLoading && (
                <div className="flex flex-col gap-3 mb-4 animate-pulse">
                  <div className="flex gap-2">
                    <div className="w-10 h-10 rounded-full bg-gray-200" />
                    <div className="flex-1">
                      <div className="w-3/4 h-16 bg-gray-200 rounded-xl" />
                    </div>
                  </div>
                  <div className="flex gap-2 justify-end">
                    <div className="flex-1" />
                    <div className="w-2/3 h-12 bg-blue-100 rounded-xl" />
                    <div className="w-10 h-10 rounded-full bg-gray-200" />
                  </div>
                  <div className="flex gap-2">
                    <div className="w-10 h-10 rounded-full bg-gray-200" />
                    <div className="flex-1">
                      <div className="w-1/2 h-14 bg-gray-200 rounded-xl" />
                    </div>
                  </div>
                </div>
              )}

              {/* Messages Mapping */}
              {currentMessages.map((msg, index) => (
                <MessageBubble
                  key={msg.id || index}
                  msg={msg}
                  isMe={String(msg.senderId) === String(user?.id)}
                />
              ))}
              <div ref={messagesEndRef} />

              {/* Chat Disabled Overlay */}
              {!isChatFeatureEnabled && (
                <div className="absolute inset-0 bg-white/95 backdrop-blur-sm flex items-center justify-center z-10">
                  <div className="max-w-md mx-auto text-center p-6">
                    <div className="mb-4">
                      <svg
                        className="w-16 h-16 mx-auto text-red-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
                        />
                      </svg>
                    </div>
                    <h3 className="text-xl font-bold text-gray-800 mb-2">
                      Fitur Chat Dinonaktifkan
                    </h3>
                    <p className="text-gray-600 mb-4">
                      {chatDisabledReason || 'Fitur chat telah dinonaktifkan oleh administrator. Anda tidak dapat mengirim atau menerima pesan saat ini.'}
                    </p>
                    {!chatDisabledReason && (
                      <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                        <p className="text-red-700 text-sm">
                          Silakan hubungi administrator untuk informasi lebih lanjut.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Input Area */}
            <div className="p-4 border-t border-gray-200 bg-white">
              {/* Image Preview */}
              {imagePreview && (
                <div className="mb-2 relative inline-block">
                  <img src={imagePreview} alt="Preview" className="h-24 w-24 object-cover rounded-lg" />
                  <button
                    onClick={handleRemoveImage}
                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center hover:bg-red-600"
                  >
                    ×
                  </button>
                </div>
              )}

              {/* Product Preview */}
              {selectedProduct && (
                <div className="mb-2 relative inline-block border rounded-lg p-2 bg-gray-50">
                  <div className="flex items-center gap-2">
                    {(selectedProduct.main_image_path || selectedProduct.image_path) && (
                      <img
                        src={`http://localhost${selectedProduct.main_image_path || selectedProduct.image_path}`}
                        alt={selectedProduct.product_name}
                        className="h-12 w-12 object-cover rounded"
                      />
                    )}
                    <div className="flex-1">
                      <div className="text-sm font-medium">{selectedProduct.product_name}</div>
                      <div className="text-xs text-green-600">Rp {selectedProduct.price?.toLocaleString('id-ID')}</div>
                    </div>
                    <button
                      onClick={() => setSelectedProduct(null)}
                      className="text-red-500 hover:text-red-700 font-bold"
                    >
                      ×
                    </button>
                  </div>
                </div>
              )}

              {!isChatFeatureEnabled && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-3">
                  <p className="text-red-700 text-sm font-medium">
                    {chatDisabledReason || 'Fitur chat telah dinonaktifkan oleh admin. Anda tidak dapat mengirim pesan.'}
                  </p>
                </div>
              )}

              <div className="flex gap-2 items-end bg-gray-50 p-2 rounded-3xl border border-gray-200 focus-within:ring-2 focus-within:ring-green-100 focus-within:border-green-300 transition-all">
                {/* Attachment Buttons */}
                <div className="flex gap-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageSelect}
                    className="hidden"
                    disabled={!isChatFeatureEnabled}
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="p-2 hover:bg-gray-200 rounded-full transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Upload Image"
                    disabled={!isChatFeatureEnabled}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </button>
                  <button
                    onClick={() => setShowProductSelector(true)}
                    className="p-2 hover:bg-gray-200 rounded-full transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Share Product"
                    disabled={!isChatFeatureEnabled}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                    </svg>
                  </button>
                </div>

                <input
                  value={inputText}
                  onChange={handleInputChange}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  placeholder={isChatFeatureEnabled ? "Ketik pesan..." : "Chat dinonaktifkan"}
                  className="flex-1 bg-transparent border-none focus:ring-0 text-sm px-3 py-2 max-h-[100px] resize-none overflow-y-auto disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={!isChatFeatureEnabled}
                />
                <button
                  onClick={handleSendMessage}
                  disabled={!isChatFeatureEnabled || (!inputText.trim() && !selectedImage && !selectedProduct)}
                  className={`
                    px-4 py-2 rounded-full text-sm font-semibold transition-colors
                    ${(isChatFeatureEnabled && (inputText.trim() || selectedImage || selectedProduct))
                        ? 'bg-green-500 text-white hover:bg-green-600 shadow-sm'
                        : 'bg-gray-200 text-gray-400 cursor-default'}
                  `}
                >
                  Kirim
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-300 bg-gray-50/30">
            {/* Optional Placeholder Icon */}
            <svg className="w-16 h-16 mb-4 text-gray-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            <h3 className="text-lg font-medium text-gray-400">Pilih percakapan</h3>
            <p className="text-sm text-gray-400">Pilih kontak di sebelah kiri untuk memulai chat.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatPage;