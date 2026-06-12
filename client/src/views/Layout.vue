<template>
  <div class="layout">
    <aside class="sidebar">
      <div class="logo">管网巡检</div>
      <nav>
        <router-link to="/" class="nav-item" exact-active-class="active">仪表盘</router-link>
        <router-link to="/scene" class="nav-item" active-class="active">三维场景</router-link>
        <router-link to="/emergency" class="nav-item" active-class="active">应急态势</router-link>
        <router-link to="/inspections" class="nav-item" active-class="active">巡检管理</router-link>
        <router-link to="/mobile-inspection" class="nav-item" active-class="active">移动巡检</router-link>
        <router-link to="/alerts" class="nav-item" active-class="active">告警中心</router-link>
        <router-link to="/disposal" class="nav-item" active-class="active">处置建议</router-link>
        <router-link to="/event-reports" class="nav-item" active-class="active">事件报告</router-link>
        <router-link to="/import" class="nav-item" active-class="active">数据导入</router-link>
        <router-link to="/report" class="nav-item" active-class="active">报表导出</router-link>
        <router-link v-if="auth.hasRole('admin')" to="/admin" class="nav-item" active-class="active">系统管理</router-link>
      </nav>
      <div class="user-info">
        <span class="username">{{ auth.user?.username || '用户' }}</span>
        <button class="logout-btn" @click="handleLogout">退出</button>
      </div>
    </aside>
    <main class="main-content">
      <router-view />
    </main>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const auth = useAuthStore()

function handleLogout() {
  auth.logout()
  router.push('/login')
}
</script>

<style scoped>
.layout {
  display: flex;
  height: 100vh;
  overflow: hidden;
}
.sidebar {
  width: 190px;
  background: #12121e;
  display: flex;
  flex-direction: column;
  border-right: 1px solid rgba(255,255,255,0.06);
  flex-shrink: 0;
  height: 100%;
}
.logo {
  padding: 22px 20px 18px;
  font-size: 17px;
  font-weight: bold;
  color: #4fc3f7;
  letter-spacing: 1px;
}
nav {
  flex: 1;
  padding: 4px 0;
  overflow-y: auto;
}
.nav-item {
  display: block;
  padding: 12px 22px;
  color: #777;
  text-decoration: none;
  font-size: 14px;
  transition: all 0.15s;
  border-left: 3px solid transparent;
}
.nav-item:hover {
  color: #ccc;
  background: rgba(255,255,255,0.03);
}
.nav-item.active {
  color: #4fc3f7;
  background: rgba(79,195,247,0.08);
  border-left-color: #4fc3f7;
}
.user-info {
  padding: 14px 18px;
  border-top: 1px solid rgba(255,255,255,0.06);
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.username { color: #999; font-size: 13px; }
.logout-btn {
  background: none;
  border: 1px solid rgba(255,255,255,0.15);
  color: #999;
  padding: 4px 12px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
  transition: all 0.15s;
}
.logout-btn:hover { color: #ef5350; border-color: #ef5350; }
.main-content {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  background: #0f0f1a;
  height: 100%;
}
</style>
