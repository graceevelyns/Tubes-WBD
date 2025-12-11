import {
  ChatMessage,
  ChatWebSocketEvents,
  TypingIndicator
} from '@/types/chat'

type EventHandler = (...args: unknown[]) => void

interface WebSocketMessage {
  type: string
  roomId?: string
  data?: unknown
  timestamp?: string
  messageId?: string
}

export class ChatWebSocketService {
  private socket: WebSocket | null = null
  private isConnected = false
  private eventHandlers: Map<string, Set<EventHandler>> = new Map()
  private reconnectTimeout: number | null = null

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const token = localStorage.getItem('php_user_token') || localStorage.getItem('admin_token')
        
        const wsUrl = token 
          ? `ws://localhost/ws/chat?token=${encodeURIComponent(token)}`
          : 'ws://localhost/ws/chat'
        
        // eslint-disable-next-line no-console
        console.log('[ChatWS v4] Connecting with token:', !!token)
        this.socket = new WebSocket(wsUrl)

        this.socket.onopen = () => {
          this.isConnected = true
          
          if (token) {
            this.socket?.send(JSON.stringify({
              type: 'authenticate',
              data: { token }
            }))
          }
          
          resolve()
        }

        this.socket.onerror = (error) => {
          this.isConnected = false
          reject(error)
        }

        this.socket.onclose = () => {
          this.isConnected = false

          if (this.reconnectTimeout) clearTimeout(this.reconnectTimeout)
          this.reconnectTimeout = window.setTimeout(() => {
            this.connect().catch(() => {
            })
          }, 3000)
        }

        this.socket.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data)
            this.handleMessage(data)
          } catch {
            // Invalid message format
          }
        }

      } catch (error) {
        reject(error)
      }
    })
  }

  private handleMessage(data: WebSocketMessage) {
    const { type, data: payload } = data

    if (type === 'authenticated') {
      return
    }

    if (type === 'auth_required') {
      const token = localStorage.getItem('php_user_token') || localStorage.getItem('admin_token')
      if (token) {
        this.socket?.send(JSON.stringify({
          type: 'authenticate',
          data: { token }
        }))
      }
      return
    }

    if (type === 'message_sent' || type === 'new_message') {
      const handlers = this.eventHandlers.get('new_message')
      if (handlers) {
        handlers.forEach(handler => handler(payload))
      }
      return
    }

    if (type === 'message_read') {
      const handlers = this.eventHandlers.get('messageRead')
      if (handlers) {
        handlers.forEach(handler => handler(payload || data))
      }
      return
    }

    const handlers = this.eventHandlers.get(type)
    if (handlers) {
      handlers.forEach(handler => handler(payload))
    }
  }

  disconnect() {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout)
      this.reconnectTimeout = null
    }
    if (this.socket) {
      this.socket.close()
      this.socket = null
      this.isConnected = false
    }
  }

  isSocketConnected(): boolean {
    return this.isConnected && this.socket?.readyState === WebSocket.OPEN
  }

  private send(data: WebSocketMessage) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(data))
    }
  }

  sendMessage(roomId: string, content: string, type: 'text' | 'image' | 'item_preview' = 'text') {
    this.send({
      type: 'send_message',
      roomId,
      data: {
        content,
        message_type: type
      }
    })
  }

  joinRoom(roomId: string) {
    this.send({
      type: 'join_room',
      roomId
    })
  }

  leaveRoom(roomId: string) {
    this.send({
      type: 'leave_room',
      roomId
    })
  }

  startTyping(roomId: string) {
    this.send({
      type: 'start_typing',
      roomId
    })
  }

  stopTyping(roomId: string) {
    this.send({
      type: 'stop_typing',
      roomId
    })
  }

  markAsRead(roomId: string, messageId: string) {
    this.send({
      type: 'mark_read',
      roomId,
      messageId
    })
  }

  onMessage(callback: (message: ChatMessage) => void) {
    this.addEventListener('new_message', callback as EventHandler)
  }

  onTyping(callback: (typing: TypingIndicator) => void) {
    this.addEventListener('typing', callback as EventHandler)
  }

  onMessageRead(callback: (data: ChatWebSocketEvents['messageRead']) => void) {
    this.addEventListener('messageRead', callback as EventHandler)
  }

  onRoomUpdated(callback: (data: ChatWebSocketEvents['roomUpdated']) => void) {
    this.addEventListener('roomUpdated', callback as EventHandler)
  }

  onUserJoined(callback: (data: ChatWebSocketEvents['userJoined']) => void) {
    this.addEventListener('userJoined', callback as EventHandler)
  }

  onUserLeft(callback: (data: ChatWebSocketEvents['userLeft']) => void) {
    this.addEventListener('userLeft', callback as EventHandler)
  }

  private addEventListener(event: string, callback: EventHandler) {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, new Set())
    }
    this.eventHandlers.get(event)!.add(callback)
  }

  offMessage(callback?: (message: ChatMessage) => void) {
    this.removeEventListener('new_message', callback as EventHandler)
  }

  offTyping(callback?: (typing: TypingIndicator) => void) {
    this.removeEventListener('typing', callback as EventHandler)
  }

  offMessageRead(callback?: (data: ChatWebSocketEvents['messageRead']) => void) {
    this.removeEventListener('messageRead', callback as EventHandler)
  }

  offRoomUpdated(callback?: (data: ChatWebSocketEvents['roomUpdated']) => void) {
    this.removeEventListener('roomUpdated', callback as EventHandler)
  }

  offUserJoined(callback?: (data: ChatWebSocketEvents['userJoined']) => void) {
    this.removeEventListener('userJoined', callback as EventHandler)
  }

  offUserLeft(callback?: (data: ChatWebSocketEvents['userLeft']) => void) {
    this.removeEventListener('userLeft', callback as EventHandler)
  }

  private removeEventListener(event: string, callback?: EventHandler) {
    if (callback) {
      this.eventHandlers.get(event)?.delete(callback)
    } else {
      this.eventHandlers.delete(event)
    }
  }

  offAllListeners() {
    this.eventHandlers.clear()
  }
}

export const chatWebSocket = new ChatWebSocketService()