import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import axios from 'axios'

interface UserInfo {
  id: string
  username: string
  realName?: string
  email?: string
  roles?: string[]
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref(localStorage.getItem('token') || '')
  const user = ref<UserInfo | null>(null)
  const roles = ref<string[]>([])
  const permissions = ref<string[]>([])
  let initialized = false

  const isAuthenticated = computed(() => !!token.value)

  function hasRole(role: string) {
    return roles.value.includes(role)
  }

  function hasPermission(perm: string) {
    return permissions.value.includes(perm)
  }

  async function login(username: string, password: string) {
    const res = await axios.post('/api/auth/login', { username, password })
    token.value = res.data.token
    user.value = res.data.user
    roles.value = res.data.user.roles || []
    localStorage.setItem('token', res.data.token)
    axios.defaults.headers.common['Authorization'] = `Bearer ${res.data.token}`
    await fetchProfile()
  }

  async function fetchProfile() {
    try {
      const res = await axios.get('/api/auth/me')
      permissions.value = res.data.permissions || []
      roles.value = res.data.roles || []
      user.value = { id: res.data.id, username: res.data.username, realName: res.data.realName, email: res.data.email, roles: res.data.roles }
    } catch {
      logout()
    }
  }

  function logout() {
    token.value = ''
    user.value = null
    roles.value = []
    permissions.value = []
    localStorage.removeItem('token')
    delete axios.defaults.headers.common['Authorization']
  }

  async function ensureInitialized() {
    if (initialized) return
    initialized = true
    if (token.value) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token.value}`
      await fetchProfile()
    }
  }

  // Synchronous header setup (non-blocking)
  if (token.value) {
    axios.defaults.headers.common['Authorization'] = `Bearer ${token.value}`
  }

  return { token, user, roles, permissions, isAuthenticated, hasRole, hasPermission, login, logout, ensureInitialized }
})
