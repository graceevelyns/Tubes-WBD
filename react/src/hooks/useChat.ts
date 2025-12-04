import { useContext } from 'react'
import { ChatContext } from '@/contexts/ChatContext'
import { ChatRoom, ChatMessage } from '@/types/chat'

export function useChat() {
  const context = useContext(ChatContext)
  
  if (!context) {
    throw new Error('useChat must be used within a ChatProvider')
  }

  const {
    state,
    loadRooms,
    loadMessages,
    sendMessage,
    setActiveRoom,
    markAsRead,
    startTyping,
    stopTyping,
    connect,
    disconnect
  } = context

  // Helper functions
  const getRoomMessages = (roomId: string): ChatMessage[] => {
    return state.messages[roomId] || []
  }

  const getUnreadCount = (roomId: string): number => {
    const messages = getRoomMessages(roomId)
    return messages.filter(msg => !msg.isRead).length
  }

  const getTotalUnreadCount = (): number => {
    return state.rooms.reduce((total, room) => total + room.unreadCount, 0)
  }

  const findRoomById = (roomId: string): ChatRoom | undefined => {
    return state.rooms.find(room => room.id === roomId)
  }

  const isRoomActive = (roomId: string): boolean => {
    return state.activeRoom?.id === roomId
  }

  return {
    // State
    rooms: state.rooms,
    activeRoom: state.activeRoom,
    isLoading: state.isLoading,
    error: state.error,
    isConnected: state.isConnected,
    
    // Actions
    loadRooms,
    loadMessages,
    sendMessage,
    setActiveRoom,
    markAsRead,
    startTyping,
    stopTyping,
    connect,
    disconnect,
    
    // Helpers
    getRoomMessages,
    getUnreadCount,
    getTotalUnreadCount,
    findRoomById,
    isRoomActive
  }
}