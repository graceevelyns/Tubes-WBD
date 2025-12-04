import { io, Socket } from 'socket.io-client'
import { 
  ChatMessage, 
  ChatWebSocketEvents, 
  TypingIndicator 
} from '@/types/chat'

export class ChatWebSocketService {
  private socket: Socket | null = null
  private isConnected = false

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.socket = io('/ws/chat', {
          transports: ['websocket'],
          withCredentials: true, // For PHP session cookies
          timeout: 10000
        })

        this.socket.on('connect', () => {
          console.log('Connected to chat WebSocket')
          this.isConnected = true
          resolve()
        })

        this.socket.on('connect_error', (error) => {
          console.error('Chat WebSocket connection error:', error)
          this.isConnected = false
          reject(error)
        })

        this.socket.on('disconnect', () => {
          console.log('Disconnected from chat WebSocket')
          this.isConnected = false
        })

      } catch (error) {
        reject(error)
      }
    })
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect()
      this.socket = null
      this.isConnected = false
    }
  }

  isSocketConnected(): boolean {
    return this.isConnected && this.socket?.connected === true
  }

  // Room management
  joinRoom(roomId: string) {
    if (this.socket) {
      this.socket.emit('joinRoom', roomId)
    }
  }

  leaveRoom(roomId: string) {
    if (this.socket) {
      this.socket.emit('leaveRoom', roomId)
    }
  }

  // Message handling
  sendMessage(roomId: string, content: string, type: 'text' | 'image' = 'text') {
    if (this.socket) {
      this.socket.emit('sendMessage', {
        roomId,
        content,
        type,
        timestamp: new Date().toISOString()
      })
    }
  }

  // Typing indicators
  startTyping(roomId: string) {
    if (this.socket) {
      this.socket.emit('startTyping', roomId)
    }
  }

  stopTyping(roomId: string) {
    if (this.socket) {
      this.socket.emit('stopTyping', roomId)
    }
  }

  // Message read receipts
  markAsRead(roomId: string, messageId: string) {
    if (this.socket) {
      this.socket.emit('markAsRead', { roomId, messageId })
    }
  }

  // Event listeners
  onMessage(callback: (message: ChatMessage) => void) {
    if (this.socket) {
      this.socket.on('message', callback)
    }
  }

  onTyping(callback: (typing: TypingIndicator) => void) {
    if (this.socket) {
      this.socket.on('typing', callback)
    }
  }

  onMessageRead(callback: (data: ChatWebSocketEvents['messageRead']) => void) {
    if (this.socket) {
      this.socket.on('messageRead', callback)
    }
  }

  onRoomUpdated(callback: (data: ChatWebSocketEvents['roomUpdated']) => void) {
    if (this.socket) {
      this.socket.on('roomUpdated', callback)
    }
  }

  onUserJoined(callback: (data: ChatWebSocketEvents['userJoined']) => void) {
    if (this.socket) {
      this.socket.on('userJoined', callback)
    }
  }

  onUserLeft(callback: (data: ChatWebSocketEvents['userLeft']) => void) {
    if (this.socket) {
      this.socket.on('userLeft', callback)
    }
  }

  // Remove event listeners
  offMessage(callback?: (message: ChatMessage) => void) {
    if (this.socket) {
      this.socket.off('message', callback)
    }
  }

  offTyping(callback?: (typing: TypingIndicator) => void) {
    if (this.socket) {
      this.socket.off('typing', callback)
    }
  }

  offMessageRead(callback?: (data: ChatWebSocketEvents['messageRead']) => void) {
    if (this.socket) {
      this.socket.off('messageRead', callback)
    }
  }

  offRoomUpdated(callback?: (data: ChatWebSocketEvents['roomUpdated']) => void) {
    if (this.socket) {
      this.socket.off('roomUpdated', callback)
    }
  }

  offUserJoined(callback?: (data: ChatWebSocketEvents['userJoined']) => void) {
    if (this.socket) {
      this.socket.off('userJoined', callback)
    }
  }

  offUserLeft(callback?: (data: ChatWebSocketEvents['userLeft']) => void) {
    if (this.socket) {
      this.socket.off('userLeft', callback)
    }
  }

  offAllListeners() {
    if (this.socket) {
      this.socket.removeAllListeners()
    }
  }
}

export const chatWebSocket = new ChatWebSocketService()