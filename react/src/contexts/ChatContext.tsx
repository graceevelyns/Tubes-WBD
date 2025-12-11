import { createContext, useContext, useReducer, useEffect, ReactNode, useState } from 'react'
import { ChatState, ChatRoom, ChatMessage } from '@/types/chat'
import { chatWebSocket } from '@/services/chatService'
import { nodeApi } from '@/services/nodeApi'
import { useAuth } from '@/contexts/AuthContext'
import { PhpUser } from '@/types/auth'
import DOMPurify from 'dompurify'
import { notificationService, NotificationPreferences } from '@/services/notificationService'

// Chat reducer
type ChatAction =
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'SET_ROOMS'; payload: ChatRoom[] }
  | { type: 'SET_ACTIVE_ROOM'; payload: ChatRoom | null }
  | { type: 'SET_MESSAGES'; payload: { roomId: string; messages: ChatMessage[] } }
  | { type: 'ADD_MESSAGE'; payload: ChatMessage }
  | { type: 'UPDATE_ROOM'; payload: { roomId: string; updates: Partial<ChatRoom> } }
  | { type: 'MARK_MESSAGE_READ'; payload: { roomId: string; messageId: string } }
  | { type: 'SET_CONNECTED'; payload: boolean }
  | { type: 'SET_TYPING'; payload: { roomId: string; isTyping: boolean; name?: string } }
  | { type: 'PREPEND_MESSAGES'; payload: { roomId: string; messages: ChatMessage[] } }

const initialState: ChatState = {
  rooms: [],
  activeRoom: null,
  messages: {},
  isLoading: false,
  error: null,
  isConnected: false,
  typingUsers: {},
}

function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload }
    case 'SET_ERROR':
      return { ...state, error: action.payload, isLoading: false }
    case 'SET_ROOMS':
      return { ...state, rooms: action.payload }
    case 'SET_ACTIVE_ROOM':
      return { ...state, activeRoom: action.payload }
    case 'SET_MESSAGES':
      return {
        ...state,
        messages: {
          ...state.messages,
          [action.payload.roomId]: action.payload.messages
        }
      }
    case 'ADD_MESSAGE':
      const updatedMessages = {
        ...state.messages,
        [action.payload.roomId]: [...(state.messages[action.payload.roomId] || []), action.payload]
      };
      
      const updatedRooms = state.rooms.map(room => {
        if (room.id === action.payload.roomId) {
          return {
            ...room,
            lastMessage: action.payload,
            updatedAt: action.payload.timestamp,
            unreadCount: room.id === state.activeRoom?.id 
              ? 0 
              : (room.unreadCount || 0) + 1 
          };
        }
        return room;
      });
      
      return {
        ...state,
        messages: updatedMessages,
        rooms: updatedRooms
      };
    case 'UPDATE_ROOM':
      return {
        ...state,
        rooms: state.rooms.map(room =>
          room.id === action.payload.roomId
            ? { ...room, ...action.payload.updates }
            : room
        ),
        activeRoom: state.activeRoom?.id === action.payload.roomId
          ? { ...state.activeRoom, ...action.payload.updates }
          : state.activeRoom
      }
    case 'MARK_MESSAGE_READ':
      if (state.messages[action.payload.roomId]) {
        return {
          ...state,
          messages: {
            ...state.messages,
            [action.payload.roomId]: state.messages[action.payload.roomId].map(msg =>
              msg.id === action.payload.messageId
                ? { ...msg, isRead: true }
                : msg
            )
          }
        }
      }
      return state
    case 'SET_CONNECTED':
      return { ...state, isConnected: action.payload }
    case 'SET_TYPING':
      const newTyping = { ...state.typingUsers };
      if (action.payload.isTyping) {
        newTyping[action.payload.roomId] = action.payload.name || 'Seseorang';
      } else {
        delete newTyping[action.payload.roomId];
      }
      return { ...state, typingUsers: newTyping };
    case 'PREPEND_MESSAGES':
      const { roomId, messages } = action.payload;
      return {
        ...state,
        messages: {
          ...state.messages,
          [roomId]: [...messages, ...(state.messages[roomId] || [])]
        }
      };

    default:
      return state
  }
}

interface ChatContextValue {
  state: ChatState
  loadRooms: () => Promise<void>
  loadMessages: (roomId: string) => Promise<void>
  sendMessage: (roomId: string, content: string, type?: 'text' | 'image' | 'item_preview') => void
  setActiveRoom: (room: ChatRoom | null) => void
  markAsRead: (roomId: string, messageId: string) => void
  startTyping: (roomId: string) => void
  stopTyping: (roomId: string) => void
  connect: () => Promise<void>
  disconnect: () => void
  typingUsers: { [roomId: string]: string };
  sendTyping: (roomId: string) => void;
  loadMoreMessages: (roomId: string, currentOffset: number) => Promise<void>;
}

const ChatContext = createContext<ChatContextValue | undefined>(undefined)

export { ChatContext }

interface ChatProviderProps {
  children: ReactNode
}

export function ChatProvider({ children }: ChatProviderProps) {
  const [state, dispatch] = useReducer(chatReducer, initialState)
  const { authState } = useAuth()
  const user = authState.user as PhpUser | null
  // Default to enabled to avoid race condition on first load
  const [notificationPreferences, setNotificationPreferences] = useState<NotificationPreferences>({
    chatEnabled: true,
    auctionEnabled: true,
    orderEnabled: true
  })

  // Fetch notification preferences
  useEffect(() => {
    const fetchPreferences = async () => {
      if (user?.id) {
        try {
          const prefs = await notificationService.getPreferences()
          // eslint-disable-next-line no-console
          console.log('[ChatContext] Fetched preferences:', prefs)
          setNotificationPreferences(prefs)
        } catch (error) {
          // eslint-disable-next-line no-console
          console.error('Failed to fetch notification preferences:', error)
          // Keep default enabled if fetch fails
        }
      }
    }
    fetchPreferences()
  }, [user?.id])

  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const transformMessage = (data: any): ChatMessage => {
      return {
        id: String(data.message_id || data.id || Date.now()),
        roomId: data.room_id || `${data.store_id}_${data.buyer_id}`,
        senderId: String(data.sender_id || data.senderId),
        senderName: data.sender_name || data.senderName || '',
        senderRole: data.sender_role || (String(data.sender_id) === String(data.buyer_id) ? 'buyer' : 'seller'),
        content: data.content,
        type: data.message_type || data.type || 'text',
        isRead: data.is_read !== undefined ? data.is_read : (data.isRead || false),
        timestamp: data.created_at || data.timestamp || new Date().toISOString()
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handleMessage = (data: any) => {
      const message = transformMessage(data)
      dispatch({ type: 'ADD_MESSAGE', payload: message })
      
      const currentUserId = user?.id || localStorage.getItem('user_id')
      // eslint-disable-next-line no-console
      console.log('[ChatContext] Notification check:', {
        currentUserId,
        userId: user?.id,
        senderId: message.senderId,
        isFromOther: currentUserId ? String(message.senderId) !== String(currentUserId) : true,
        activeRoomId: state.activeRoom?.id,
        messageRoomId: message.roomId,
        isActiveRoom: state.activeRoom?.id === message.roomId,
        notificationPermission: Notification.permission,
        chatEnabled: notificationPreferences.chatEnabled,
        preferencesObject: notificationPreferences
      })
      
      if (!currentUserId || String(message.senderId) !== String(currentUserId)) {
        // Always show notification for messages from others if chat notifications are enabled
        if (Notification.permission === 'granted' && notificationPreferences.chatEnabled) {
          // Sanitize notification content to prevent XSS
          const sanitizedContent = message.type === 'text'
            ? DOMPurify.sanitize(message.content, {
                ALLOWED_TAGS: [], // No HTML tags allowed, only plain text
                ALLOWED_ATTR: []
              }).substring(0, 100) // Limit notification body length
            : message.type === 'image'
            ? 'Mengirim gambar'
            : 'Mengirim produk';

          // Sanitize sender name too
          const sanitizedSenderName = DOMPurify.sanitize(message.senderName || 'Pengguna', {
            ALLOWED_TAGS: [],
            ALLOWED_ATTR: []
          });

          // eslint-disable-next-line no-console
          console.log('[ChatContext] Creating notification:', sanitizedContent)

          // Use unique tag per message to allow multiple notifications
          const notification = new Notification(`Pesan baru dari ${sanitizedSenderName}`, {
            body: sanitizedContent,
            icon: '/logo.png',
            tag: `chat-${message.roomId}-${message.id}`, // Unique tag per message
            badge: '/logo.png',
            requireInteraction: false, // Don't force interaction
            silent: false
          })

          notification.onclick = () => {
            window.focus()
            notification.close()
          }
        } else if (Notification.permission !== 'granted') {
          // eslint-disable-next-line no-console
          console.log('[ChatContext] Notification permission not granted:', Notification.permission)
        } else if (!notificationPreferences.chatEnabled) {
          // eslint-disable-next-line no-console
          console.log('[ChatContext] Chat notifications disabled in preferences')
        }
      }
    }

    const handleMessageRead = (data: { roomId: string; messageId: string }) => {
      // eslint-disable-next-line no-console
      console.log('[ChatContext] Message read:', data)
      dispatch({ type: 'MARK_MESSAGE_READ', payload: data })
    }

    const handleRoomUpdated = (data: { roomId: string; updates: Partial<ChatRoom> }) => {
      dispatch({ type: 'UPDATE_ROOM', payload: data })
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handleTyping = (payload: any) => {
      dispatch({ type: 'SET_TYPING', payload });

      if (payload.isTyping) {
        setTimeout(() => {
          dispatch({ type: 'SET_TYPING', payload: { ...payload, isTyping: false } });
        }, 3000);
      }
    };

    chatWebSocket.onMessage(handleMessage)
    chatWebSocket.onMessageRead(handleMessageRead)
    chatWebSocket.onRoomUpdated(handleRoomUpdated)
    chatWebSocket.onTyping(handleTyping)

    return () => {
      chatWebSocket.offMessage(handleMessage)
      chatWebSocket.offMessageRead(handleMessageRead)
      chatWebSocket.offRoomUpdated(handleRoomUpdated)
      chatWebSocket.offTyping(handleTyping)
    }
  }, [state.activeRoom, user?.id, notificationPreferences])

  const connect = async () => {
    try {
      await chatWebSocket.connect()
      dispatch({ type: 'SET_CONNECTED', payload: true })
    } catch {
      dispatch({ type: 'SET_ERROR', payload: 'Failed to connect to chat' })
      dispatch({ type: 'SET_CONNECTED', payload: false })
    }
  }

  const disconnect = () => {
    chatWebSocket.disconnect()
    dispatch({ type: 'SET_CONNECTED', payload: false })
  }

  const loadRooms = async () => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true })
      const rooms = await nodeApi.getChatRooms()
      dispatch({ type: 'SET_ROOMS', payload: rooms })
      dispatch({ type: 'SET_ERROR', payload: null })
    } catch {
      dispatch({ type: 'SET_ERROR', payload: 'Failed to load chat rooms' })
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false })
    }
  }

  const loadMessages = async (roomId: string) => {
    try {
      const messages = await nodeApi.getChatMessages(roomId, 1, 50)
      dispatch({ type: 'SET_MESSAGES', payload: { roomId, messages } })
    } catch {
      dispatch({ type: 'SET_ERROR', payload: 'Failed to load messages' })
    }
  }

  const sendMessage = (roomId: string, content: string, type: 'text' | 'image' | 'item_preview' = 'text') => {
    // eslint-disable-next-line no-console
    console.log('[ChatContext] Sending message:', { roomId, content, type })
    chatWebSocket.sendMessage(roomId, content, type as 'text' | 'image')
  }

  const setActiveRoom = (room: ChatRoom | null) => {
    if (state.activeRoom) {
      chatWebSocket.leaveRoom(state.activeRoom.id)
    }

    if (room) {
      chatWebSocket.joinRoom(room.id)
      loadMessages(room.id)
    }

    dispatch({ type: 'SET_ACTIVE_ROOM', payload: room })
  }

  const markAsRead = (roomId: string, messageId: string) => {
    chatWebSocket.markAsRead(roomId, messageId)
  }

  const startTyping = (roomId: string) => {
    chatWebSocket.startTyping(roomId)
  }

  const stopTyping = (roomId: string) => {
    chatWebSocket.stopTyping(roomId)
  }

  const sendTyping = (roomId: string) => {
    chatWebSocket.startTyping(roomId)
  };

  const loadMoreMessages = async (roomId: string, currentMessageCount: number) => {
    try {

      const page = Math.floor(currentMessageCount / 50) + 1
      const olderMessages = await nodeApi.getChatMessages(roomId, page, 50)

      if (olderMessages.length > 0) {
        dispatch({ type: 'PREPEND_MESSAGES', payload: { roomId, messages: olderMessages } })
      }
    } catch (error) {
      console.error('Failed to load more messages:', error)
    }
  };
  const value: ChatContextValue = {
    state,
    loadRooms,
    loadMessages,
    sendMessage,
    setActiveRoom,
    markAsRead,
    startTyping,
    stopTyping,
    connect,
    disconnect,
    typingUsers: state.typingUsers,
    sendTyping,
    loadMoreMessages
  }

  return (
    <ChatContext.Provider value={value}>
      {children}
    </ChatContext.Provider>
  )
}

export function useChat(): ChatContextValue {
  const context = useContext(ChatContext)
  if (context === undefined) {
    throw new Error('useChat must be used within a ChatProvider')
  }
  return context
}