export interface User {
  id: string
  username: string
  realName?: string
  email?: string
  phone?: string
  avatarUrl?: string
  status: 'active' | 'disabled'
  roles?: Role[]
  createdAt: string
}

export interface Role {
  id: string
  name: string
  description?: string
  permissions?: Permission[]
}

export interface Permission {
  id: string
  resource: string
  action: string
  description?: string
}

export interface LoginRequest {
  username: string
  password: string
}

export interface LoginResponse {
  token: string
  user: User
}

export interface TokenPayload {
  userId: string
  username: string
  roles: string[]
  permissions: string[]
}
