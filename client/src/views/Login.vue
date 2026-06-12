<template>
  <div class="login-page">
    <div class="login-card">
      <h2>地下管网巡检系统</h2>
      <form @submit.prevent="handleLogin" class="login-form">
        <div class="form-field">
          <input v-model="form.username" placeholder="用户名" autocomplete="username" />
        </div>
        <div class="form-field">
          <input v-model="form.password" type="password" placeholder="密码" autocomplete="current-password" />
        </div>
        <button type="submit" class="login-btn" :disabled="loading">
          {{ loading ? '登录中...' : '登 录' }}
        </button>
      </form>
      <p v-if="error" class="error-msg">{{ error }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const auth = useAuthStore()
const form = ref({ username: '', password: '' })
const loading = ref(false)
const error = ref('')

async function handleLogin() {
  if (!form.value.username || !form.value.password) {
    error.value = '请输入用户名和密码'
    return
  }
  loading.value = true
  error.value = ''
  try {
    await auth.login(form.value.username, form.value.password)
    router.push('/')
  } catch (e: any) {
    error.value = e.response?.data?.error || '登录失败，请检查网络'
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-page {
  width: 100%; height: 100vh;
  display: flex; align-items: center; justify-content: center;
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
}
.login-card {
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 16px;
  padding: 48px 40px;
  width: 380px;
  backdrop-filter: blur(12px);
}
.login-card h2 {
  color: white;
  text-align: center;
  margin-bottom: 36px;
  font-size: 22px;
}
.form-field { margin-bottom: 16px; }
.form-field input {
  width: 100%;
  padding: 12px 14px;
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.15);
  border-radius: 8px;
  color: white;
  font-size: 15px;
  outline: none;
  transition: border-color 0.2s;
}
.form-field input:focus { border-color: #4fc3f7; }
.form-field input::placeholder { color: #666; }
.login-btn {
  width: 100%;
  padding: 12px;
  background: linear-gradient(135deg, #4fc3f7, #2196f3);
  border: none;
  border-radius: 8px;
  color: white;
  font-size: 16px;
  font-weight: bold;
  cursor: pointer;
  margin-top: 8px;
  transition: opacity 0.2s;
}
.login-btn:hover { opacity: 0.9; }
.login-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.error-msg { color: #f56c6c; text-align: center; margin-top: 14px; font-size: 14px; }
</style>
