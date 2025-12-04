import { useEffect, useRef, useState } from 'react'
import { io, Socket } from 'socket.io-client'

export interface UseWebSocketOptions {
  url: string
  autoConnect?: boolean
  withCredentials?: boolean
  transports?: string[]
  timeout?: number
}

export interface UseWebSocketReturn {
  socket: Socket | null
  connected: boolean
  connect: () => void
  disconnect: () => void
  emit: (event: string, data?: any) => void
  on: (event: string, callback: (data: any) => void) => void
  off: (event: string, callback?: (data: any) => void) => void
}

export function useWebSocket(options: UseWebSocketOptions): UseWebSocketReturn {
  const {
    url,
    autoConnect = true,
    withCredentials = true,
    transports = ['websocket'],
    timeout = 10000
  } = options

  const [connected, setConnected] = useState(false)
  const socketRef = useRef<Socket | null>(null)
  const listenersRef = useRef<Map<string, (data: any) => void>>(new Map())

  const connect = () => {
    if (socketRef.current?.connected) {
      return
    }

    socketRef.current = io(url, {
      transports,
      withCredentials,
      timeout
    })

    socketRef.current.on('connect', () => {
      console.log(`Connected to ${url}`)
      setConnected(true)
    })

    socketRef.current.on('disconnect', () => {
      console.log(`Disconnected from ${url}`)
      setConnected(false)
    })

    socketRef.current.on('connect_error', (error) => {
      console.error(`Connection error to ${url}:`, error)
      setConnected(false)
    })

    // Re-attach listeners
    listenersRef.current.forEach((callback, event) => {
      socketRef.current?.on(event, callback)
    })
  }

  const disconnect = () => {
    if (socketRef.current) {
      socketRef.current.disconnect()
      socketRef.current = null
      setConnected(false)
    }
  }

  const emit = (event: string, data?: any) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit(event, data)
    } else {
      console.warn(`Cannot emit ${event}: socket not connected`)
    }
  }

  const on = (event: string, callback: (data: any) => void) => {
    listenersRef.current.set(event, callback)
    if (socketRef.current) {
      socketRef.current.on(event, callback)
    }
  }

  const off = (event: string, callback?: (data: any) => void) => {
    if (callback) {
      listenersRef.current.delete(event)
    }
    if (socketRef.current) {
      socketRef.current.off(event, callback)
    }
  }

  useEffect(() => {
    if (autoConnect) {
      connect()
    }

    return () => {
      disconnect()
    }
  }, [url])

  return {
    socket: socketRef.current,
    connected,
    connect,
    disconnect,
    emit,
    on,
    off
  }
}