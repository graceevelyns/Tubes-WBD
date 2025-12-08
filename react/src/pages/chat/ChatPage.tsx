import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useChat } from '@/contexts/ChatContext';
import { formatRelativeTime, formatTime } from '@/utils/format';
import { useAuth } from '@/contexts/AuthContext';
import { PhpUser } from '@/types/auth';
import { useNavigate } from 'react-router-dom';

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

const MessageBubble = ({ msg, isMe }: { msg: any; isMe: boolean }) => (
  <div
    className={`flex mb-2 ${isMe ? 'justify-end pl-12' : 'justify-start pr-12'}`}
  >
    <div
      className={`relative min-w-[80px] p-2.5 px-3.5 shadow-sm ${
        isMe
          ? 'bg-blue-50 text-gray-800 rounded-t-xl rounded-bl-xl'
          : 'bg-gray-100 text-gray-800 rounded-t-xl rounded-br-xl'
      }`}
    >
      <div className="text-sm leading-snug whitespace-pre-wrap">{msg.content}</div>
      <div className="flex justify-end items-center mt-1 gap-1">
        <span className="text-[10px] text-gray-400">{formatTime(msg.created_at)}</span>
        {isMe && (
          <span className={`text-xs ${msg.is_read ? 'text-blue-500' : 'text-gray-300'}`}>
            {msg.is_read ? '✓✓' : '✓'}
          </span>
        )}
      </div>
    </div>
  </div>
);

// --- MAIN PAGE ---
const ChatPage = () => {
  const navigate = useNavigate();
  const { authState } = useAuth();
  const user = authState.user as PhpUser | null;

  const {
    state,
    loadRooms,
    setActiveRoom,
    sendMessage,
    connect,
    loadMoreMessages,
    sendTyping,
    typingUsers,
  } = useChat();

  const { rooms, activeRoom, messages, isLoading, isConnected } = state;

  const [searchTerm, setSearchTerm] = useState('');
  const [inputText, setInputText] = useState('');
  const [showMobileChat, setShowMobileChat] = useState(false);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (user) {
        connect(); 
        loadRooms();
    }
  }, [user]); 

  const filteredRooms = useMemo(() => {
    let result = rooms;
    if (searchTerm && user) {
      result = rooms.filter((r) => {
        if (user.role === 'buyer') {
          return r.sellerName.toLowerCase().includes(searchTerm.toLowerCase());
        } else {
          return r.buyerName.toLowerCase().includes(searchTerm.toLowerCase());
        }
      });
    }
    return result.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }, [rooms, searchTerm, user]);

  const currentMessages = activeRoom ? messages[activeRoom.id] || [] : [];

  useEffect(() => {
    if (!isHistoryLoading) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [currentMessages.length, activeRoom?.id, typingUsers, isHistoryLoading]);

  const handleScroll = async (e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop } = e.currentTarget;
    if (scrollTop === 0 && activeRoom && !isHistoryLoading) {
      setIsHistoryLoading(true);
      await loadMoreMessages(activeRoom.id, currentMessages.length);
      setIsHistoryLoading(false);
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

  const onSelectRoom = (room: any) => {
      setActiveRoom(room);
      setShowMobileChat(true);
  }

  return (
    <div className="flex h-screen bg-white font-sans overflow-hidden">
      
      {/* SIDEBAR */}
      <div 
        className={`
            w-full md:w-[350px] flex-col bg-white border-r border-gray-200 
            ${showMobileChat ? 'hidden md:flex' : 'flex'}
        `}
      >
        {/* Sidebar Header */}
        <div className="p-4 border-b border-gray-100">
          <div className="flex justify-between items-center mb-4">
            <h2 className="m-0 text-xl font-semibold text-gray-800">Chat</h2>
            <span
              className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                isConnected ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
              }`}
            >
              {isConnected ? '● Online' : '○ Offline'}
            </span>
          </div>
          <div className="relative">
            <input
              placeholder="Cari chat..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full py-2.5 px-3 rounded-lg border border-gray-200 bg-gray-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-300 transition-all"
            />
          </div>
        </div>

        {/* Room List */}
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <ChatSkeleton />
          ) : filteredRooms.length === 0 ? (
            <div className="p-10 text-center text-gray-400">
              <p>Belum ada percakapan</p>
            </div>
          ) : (
            filteredRooms.map((room) => {
              const isActive = activeRoom?.id === room.id;
              const unread = room.unreadCount || 0;
              const partnerName = user?.role === 'buyer' ? room.sellerName : room.buyerName;
              const partnerImage = '/default-avatar.png'; 

              return (
                <div
                  key={room.id}
                  onClick={() => onSelectRoom(room)}
                  className={`
                    flex p-4 cursor-pointer border-b border-gray-50 transition-colors hover:bg-gray-50
                    ${isActive ? 'bg-blue-50/60' : 'bg-white'}
                  `}
                >
                  <div className="mr-3">
                    <div
                      className="w-12 h-12 rounded-full bg-gray-200 bg-cover bg-center"
                      style={{ backgroundImage: `url('${partnerImage}')` }}
                    />
                  </div>
                  <div className="flex-1 overflow-hidden">
                    <div className="flex justify-between mb-1">
                      <span className="font-semibold text-[15px] text-gray-900 truncate pr-2">
                        {partnerName}
                      </span>
                      <span className={`text-[11px] whitespace-nowrap ${unread > 0 ? 'text-blue-500 font-medium' : 'text-gray-400'}`}>
                        {room.lastMessage?.timestamp
                          ? formatRelativeTime(room.lastMessage?.timestamp)
                          : ''}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <div className={`text-[13px] truncate max-w-[85%] ${unread > 0 ? 'text-gray-800 font-medium' : 'text-gray-500'}`}>
                        {room.lastMessage?.content || 'Belum ada pesan'}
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
            <div className="h-[60px] px-4 border-b border-gray-200 flex items-center bg-white z-10">
              <button
                onClick={() => setShowMobileChat(false)}
                className="mr-3 md:hidden p-2 -ml-2 text-gray-600 hover:bg-gray-100 rounded-full"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              </button>
              
              <div className="w-9 h-9 rounded-full bg-gray-200 mr-3" />
              <div>
                <div className="font-bold text-gray-800 text-sm">
                  {user?.role === 'buyer' ? activeRoom.sellerName : activeRoom.buyerName}
                </div>
                {typingUsers[activeRoom.id] && (
                  <div className="text-[11px] text-blue-500 italic animate-pulse">
                    sedang mengetik...
                  </div>
                )}
              </div>
            </div>

            {/* Chat Messages Area */}
            <div
              ref={chatContainerRef}
              onScroll={handleScroll}
              className="flex-1 overflow-y-auto p-4 flex flex-col bg-gray-50/50"
            >
              {isHistoryLoading && (
                <div className="text-center py-2 text-xs text-gray-400">
                  Memuat pesan...
                </div>
              )}
              
              {/* Messages Mapping */}
              {[...currentMessages].reverse().map((msg, index) => (
                <MessageBubble
                  key={msg.id || index}
                  msg={msg}
                  isMe={String(msg.senderId) === String(user?.id)} 
                />
              ))}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="p-4 border-t border-gray-200 bg-white">
              <div className="flex gap-2 items-end bg-gray-50 p-2 rounded-3xl border border-gray-200 focus-within:ring-2 focus-within:ring-blue-100 focus-within:border-blue-300 transition-all">
                <input
                  value={inputText}
                  onChange={handleInputChange}
                  onKeyDown={(e) =>
                    e.key === 'Enter' && sendMessage(activeRoom.id, inputText)
                  }
                  placeholder="Ketik pesan..."
                  className="flex-1 bg-transparent border-none focus:ring-0 text-sm px-3 py-2 max-h-[100px] resize-none overflow-y-auto"
                />
                <button
                  onClick={() => {
                    sendMessage(activeRoom.id, inputText);
                    setInputText('');
                  }}
                  disabled={!inputText.trim()}
                  className={`
                    px-4 py-2 rounded-full text-sm font-semibold transition-colors
                    ${inputText.trim() 
                        ? 'bg-blue-500 text-white hover:bg-blue-600 shadow-sm' 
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