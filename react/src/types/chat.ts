export interface ChatRoom {
  id: string
  buyerId: string
  sellerId: string
  storeId: number
  productId?: string
  buyerName: string
  sellerName: string
  productName?: string
  partnerImagePath?: string | null
  lastMessage?: ChatMessage
  unreadCount: number
  createdAt: string
  updatedAt: string
}

export interface ChatMessage {
  id: string
  roomId: string
  senderId: string
  senderName: string
  senderRole: 'buyer' | 'seller'
  content: string
  type: 'text' | 'image' | 'system'
  imageUrl?: string
  isRead: boolean
  timestamp: string
}

export interface SendMessageRequest {
  roomId: string
  content: string
  type: 'text' | 'image'
  imageFile?: File
}

export interface ChatState {
  rooms: ChatRoom[]
  activeRoom: ChatRoom | null
  messages: Record<string, ChatMessage[]>
  isLoading: boolean
  error: string | null
  isConnected: boolean
  typingUsers: { [roomId: string]: string }
}

export interface TypingIndicator {
  roomId: string
  userId: string
  userName: string
  isTyping: boolean
}

// WebSocket Events
export interface ChatWebSocketEvents {
  message: ChatMessage
  messageRead: {
    roomId: string
    messageId: string
    readBy: string
  }
  typing: TypingIndicator
  roomUpdated: {
    roomId: string
    updates: Partial<ChatRoom>
  }
  userJoined: {
    roomId: string
    userId: string
    userName: string
  }
  userLeft: {
    roomId: string
    userId: string
  }
}