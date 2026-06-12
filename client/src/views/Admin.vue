<template>
  <div class="admin-page">
    <h2>系统管理</h2>
    <div class="tabs">
      <button class="tab" :class="{ active: tab === 'users' }" @click="tab = 'users'">用户管理</button>
      <button class="tab" :class="{ active: tab === 'perf' }" @click="tab = 'perf'; loadPerfLogs()">性能日志</button>
    </div>

    <!-- 用户管理 -->
    <div v-if="tab === 'users'">
      <table class="data-table">
        <thead><tr><th>用户名</th><th>姓名</th><th>邮箱</th><th>角色</th><th>状态</th><th>操作</th></tr></thead>
        <tbody>
          <tr v-for="user in users" :key="user.id">
            <td>{{ user.username }}</td>
            <td>{{ user.realName || '-' }}</td>
            <td>{{ user.email || '-' }}</td>
            <td><span v-for="r in user.roles" :key="r" class="role-tag">{{ r }}</span></td>
            <td><span :class="user.status === 'active' ? 'st-ok' : 'st-off'">{{ user.status }}</span></td>
            <td class="actions-cell">
              <button class="sm-btn" @click="openRoleEdit(user)">编辑角色</button>
              <button class="sm-btn" :class="user.status === 'active' ? 'red' : 'green'" @click="toggleStatus(user)">
                {{ user.status === 'active' ? '禁用' : '启用' }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 性能日志 -->
    <div v-if="tab === 'perf'">
      <table class="data-table">
        <thead><tr><th>接口</th><th>方法</th><th>耗时(ms)</th><th>状态码</th><th>时间</th></tr></thead>
        <tbody>
          <tr v-for="log in perfLogs" :key="log.id">
            <td>{{ log.endpoint }}</td>
            <td>{{ log.method }}</td>
            <td :class="log.duration_ms > 500 ? 'slow' : ''">{{ log.duration_ms }}</td>
            <td>{{ log.status_code }}</td>
            <td>{{ new Date(log.created_at).toLocaleString('zh-CN') }}</td>
          </tr>
          <tr v-if="!perfLogs.length"><td colspan="5" class="empty-row">暂无日志</td></tr>
        </tbody>
      </table>
    </div>

    <!-- 角色编辑弹窗 -->
    <div v-if="showRoleDialog" class="modal-overlay" @click.self="showRoleDialog = false">
      <div class="modal-card">
        <h3>编辑角色 - {{ editingUser?.username }}</h3>
        <div class="checkbox-group">
          <label v-for="r in allRoles" :key="r">
            <input type="checkbox" :value="r" v-model="selectedRoles" /> {{ r }}
          </label>
        </div>
        <div class="modal-footer">
          <button class="cancel-btn" @click="showRoleDialog = false">取消</button>
          <button class="primary-btn" @click="saveRoles">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import axios from 'axios'

const tab = ref('users')
const users = ref<any[]>([])
const perfLogs = ref<any[]>([])
const showRoleDialog = ref(false)
const editingUser = ref<any>(null)
const selectedRoles = ref<string[]>([])
const allRoles = ['admin', 'inspector', 'operator', 'viewer']

async function loadUsers() {
  try { users.value = (await axios.get('/api/admin/users')).data } catch {}
}

async function loadPerfLogs() {
  try { perfLogs.value = (await axios.get('/api/performance/logs', { params: { pageSize: 50 } })).data.data || [] } catch {}
}

function openRoleEdit(user: any) {
  editingUser.value = user
  selectedRoles.value = [...(user.roles || [])]
  showRoleDialog.value = true
}

async function saveRoles() {
  await axios.put(`/api/admin/users/${editingUser.value.id}/roles`, { roleNames: selectedRoles.value })
  showRoleDialog.value = false
  await loadUsers()
}

async function toggleStatus(user: any) {
  const newStatus = user.status === 'active' ? 'disabled' : 'active'
  await axios.put(`/api/admin/users/${user.id}/status`, { status: newStatus })
  await loadUsers()
}

onMounted(loadUsers)
</script>

<style scoped>
.admin-page { padding: 24px; color: white; }
.admin-page h2 { margin-bottom: 16px; font-size: 20px; }
.tabs { display: flex; gap: 4px; margin-bottom: 20px; }
.tab { background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.1); color: #aaa; padding: 8px 20px; border-radius: 6px; cursor: pointer; font-size: 13px; }
.tab.active { background: rgba(79,195,247,0.1); border-color: #4fc3f7; color: #4fc3f7; }
.data-table { width: 100%; border-collapse: collapse; }
.data-table th, .data-table td { padding: 10px 12px; text-align: left; border-bottom: 1px solid rgba(255,255,255,0.06); font-size: 13px; }
.data-table th { color: #888; font-weight: normal; }
.data-table td { color: #ddd; }
.role-tag { background: rgba(79,195,247,0.15); color: #4fc3f7; padding: 1px 6px; border-radius: 3px; font-size: 11px; margin-right: 4px; }
.st-ok { color: #81c784; }
.st-off { color: #ef5350; }
.actions-cell { display: flex; gap: 6px; }
.sm-btn { background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.15); color: #ccc; padding: 4px 10px; border-radius: 4px; cursor: pointer; font-size: 12px; }
.sm-btn.red { border-color: #f44336; color: #ef5350; }
.sm-btn.green { border-color: #4caf50; color: #81c784; }
.slow { color: #ef5350; font-weight: bold; }
.empty-row { text-align: center; color: #666; }
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 100; }
.modal-card { background: #1e1e2e; border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 28px; min-width: 350px; }
.modal-card h3 { margin-bottom: 16px; }
.checkbox-group { display: flex; flex-direction: column; gap: 10px; }
.checkbox-group label { display: flex; align-items: center; gap: 8px; color: #ddd; cursor: pointer; font-size: 14px; }
.modal-footer { display: flex; justify-content: flex-end; gap: 10px; margin-top: 24px; }
.cancel-btn { background: none; border: 1px solid #555; color: #aaa; padding: 8px 16px; border-radius: 6px; cursor: pointer; }
.primary-btn { background: #4fc3f7; border: none; color: #111; padding: 8px 18px; border-radius: 6px; cursor: pointer; font-weight: bold; }
</style>
