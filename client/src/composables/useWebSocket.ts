import { ref, onBeforeUnmount } from 'vue'
import { io as ioClient, Socket } from 'socket.io-client'
import { useAuthStore } from '@/stores/auth'

export function useWebSocket() {
  const socket = ref<Socket | null>(null)
  const connected = ref(false)

  function connect(): Socket | null {
    const auth = useAuthStore()
    if (!auth.token) return null

    if (socket.value?.connected) return socket.value

    const s = ioClient({
      auth: { token: auth.token },
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: 5
    })

    s.on('connect', () => { connected.value = true })
    s.on('disconnect', () => { connected.value = false })
    s.on('connect_error', () => { connected.value = false })

    socket.value = s
    return s
  }

  function disconnect() {
    socket.value?.disconnect()
    socket.value = null
    connected.value = false
  }

  function on(event: string, handler: (...args: any[]) => void) {
    socket.value?.on(event, handler)
  }

  function emit(event: string, ...args: unknown[]) {
    socket.value?.emit(event, ...args)
  }

  onBeforeUnmount(disconnect)

  return { socket, connected, connect, disconnect, on, emit }
}
