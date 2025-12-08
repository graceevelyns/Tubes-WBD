import React, { createContext, useContext, useReducer, useEffect, ReactNode } from 'react'
import { ChatState, ChatRoom, ChatMessage, TypingIndicator } from '@/types/chat'
import { chatWebSocket } from '@/services/chatService'
import { nodeApi } from '@/services/nodeApi'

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
      return {
        ...state,
        messages: {
          ...state.messages,
          [action.payload.roomId]: [...(state.messages[action.payload.roomId] || []), action.payload]
        }
      }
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
          [roomId]: [...state.messages[action.payload.roomId], ...(state.messages[roomId] || [])]
        }
      };

    default:
      return state
  }
}

// Context
interface ChatContextValue {
  state: ChatState
  loadRooms: () => Promise<void>
  loadMessages: (roomId: string) => Promise<void>
  sendMessage: (roomId: string, content: string) => void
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

// Export the context for direct usage if needed  
export { ChatContext }

// Provider
interface ChatProviderProps {
  children: ReactNode
}

export function ChatProvider({ children }: ChatProviderProps) {
  const [state, dispatch] = useReducer(chatReducer, initialState)

  // WebSocket event handlers
  useEffect(() => {
    const handleMessage = (message: ChatMessage) => {
      dispatch({ type: 'ADD_MESSAGE', payload: message })
    }

    const handleMessageRead = (data: { roomId: string; messageId: string }) => {
      dispatch({ type: 'MARK_MESSAGE_READ', payload: data })
    }

    const handleRoomUpdated = (data: { roomId: string; updates: Partial<ChatRoom> }) => {
      dispatch({ type: 'UPDATE_ROOM', payload: data })
    }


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
  }, [])

  const connect = async () => {
    try {
      await chatWebSocket.connect()
      dispatch({ type: 'SET_CONNECTED', payload: true })
    } catch (error) {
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
    } catch (error) {
      dispatch({ type: 'SET_ERROR', payload: 'Failed to load chat rooms' })
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false })
    }
  }

  const loadMessages = async (roomId: string) => {
    try {
      const messages = await nodeApi.getChatMessages(roomId)
      dispatch({ type: 'SET_MESSAGES', payload: { roomId, messages } })
    } catch (error) {
      dispatch({ type: 'SET_ERROR', payload: 'Failed to load messages' })
    }
  }

  const sendMessage = (roomId: string, content: string) => {
    chatWebSocket.sendMessage(roomId, content)
  }

  const setActiveRoom = (room: ChatRoom | null) => {
    // Leave previous room
    if (state.activeRoom) {
      chatWebSocket.leaveRoom(state.activeRoom.id)
    }

    // Join new room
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
    
  };

  const loadMoreMessages = async (roomId: string, offset: number) => {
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