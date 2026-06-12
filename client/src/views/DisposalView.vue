<template>
  <div class="disposal-page">
    <div class="page-header">
      <h1>智能处置建议</h1>
      <div class="header-actions">
        <select v-model="filterStatus" class="filter-select" @change="loadSuggestions">
          <option value="">全部状态</option>
          <option value="pending">待处理</option>
          <option value="accepted">已接受</option>
          <option value="executed">已执行</option>
          <option value="rejected">已拒绝</option>
        </select>
        <button class="btn-rules" @click="showRules = true">规则管理</button>
      </div>
    </div>

    <div v-if="disposalStore.criticalSuggestions.length" class="critical-banner">
      {{ disposalStore.criticalSuggestions.length }} 条紧急建议待处理
    </div>

    <div class="suggestions-grid">
      <div v-for="s in disposalStore.suggestions" :key="s.id" class="suggestion-card" :class="`priority-${s.priority}`">
        <div class="card-header">
          <span class="priority-badge" :class="`priority-${s.priority}`">{{ priorityLabel(s.priority) }}</span>
          <span class="status-badge" :class="`status-${s.status}`">{{ statusLabel(s.status) }}</span>
          <span class="card-time">{{ formatTime(s.createdAt) }}</span>
        </div>
        <h3 class="card-title">{{ s.title }}</h3>
        <p v-if="s.description" class="card-desc">{{ s.description }}</p>

        <div v-if="s.historicalReferences?.length" class="historical-refs">
          <span class="ref-label">相似历史:</span>
          <span v-for="(ref, i) in s.historicalReferences.slice(0, 2)" :key="i" class="ref-item">
            {{ ref.resolution }} (相似度 {{ Math.round(ref.similarity * 100) }}%)
          </span>
        </div>

        <div v-if="s.status === 'pending'" class="card-actions">
          <button v-for="(action, idx) in s.recommendedActions" :key="idx" class="action-btn" :class="`action-${action.type}`" @click="handleExecute(s.id, idx)">
            {{ action.label }}
          </button>
          <div class="card-controls">
            <button class="btn-accept" @click="handleAccept(s.id)">采纳</button>
            <button class="btn-reject" @click="handleReject(s.id)">忽略</button>
          </div>
        </div>

        <div v-else-if="s.status === 'executed'" class="executed-info">
          已执行处置操作
        </div>
      </div>

      <div v-if="!disposalStore.suggestions.length && !disposalStore.loading" class="empty-state">
        暂无处置建议
      </div>
    </div>

    <!-- Rules Management Modal -->
    <div v-if="showRules" class="modal-overlay" @click.self="showRules = false">
      <div class="modal-content modal-large">
        <div class="modal-header">
          <h3>处置规则管理</h3>
          <button class="btn-close" @click="showRules = false">&times;</button>
        </div>
        <div class="rules-list">
          <div v-for="rule in disposalStore.rules" :key="rule.id" class="rule-item">
            <div class="rule-info">
              <span class="rule-name">{{ rule.name }}</span>
              <span class="rule-priority" :class="`priority-${rule.priority}`">{{ priorityLabel(rule.priority) }}</span>
              <span class="rule-status" :class="{ disabled: !rule.enabled }">{{ rule.enabled ? '启用' : '停用' }}</span>
            </div>
            <p class="rule-desc">{{ rule.description || '无描述' }}</p>
            <div class="rule-actions">
              <button class="btn-sm" @click="toggleRule(rule)">{{ rule.enabled ? '停用' : '启用' }}</button>
              <button class="btn-sm btn-danger" @click="handleDeleteRule(rule.id)">删除</button>
            </div>
          </div>
        </div>
        <div class="add-rule-section">
          <h4>添加规则</h4>
          <div class="form-row">
            <input v-model="newRule.name" placeholder="规则名称" />
            <select v-model="newRule.priority">
              <option value="critical">紧急</option>
              <option value="high">高</option>
              <option value="medium">中</option>
              <option value="low">低</option>
            </select>
          </div>
          <input v-model="newRule.description" placeholder="规则描述" class="full-width" />
          <button class="btn-confirm" @click="handleCreateRule">创建规则</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useDisposalStore } from '@/stores/disposal'
import { useWebSocket } from '@/composables/useWebSocket'
import type { DisposalRule, SuggestionPriority } from '@pipeline/shared'

const disposalStore = useDisposalStore()
const { connect, disconnect, on } = useWebSocket()

const filterStatus = ref('')
const showRules = ref(false)
const newRule = ref({ name: '', description: '', priority: 'medium' as SuggestionPriority })

onMounted(async () => {
  await loadSuggestions()
  await disposalStore.fetchRules()
  connect()
  on('disposal:suggestion_created', () => loadSuggestions())
})

async function loadSuggestions() {
  await disposalStore.fetchSuggestions(filterStatus.value ? { status: filterStatus.value as never } : undefined)
}

async function handleAccept(id: string) {
  await disposalStore.acceptSuggestion(id)
}

async function handleReject(id: string) {
  await disposalStore.rejectSuggestion(id)
}

async function handleExecute(suggestionId: string, actionIndex: number) {
  await disposalStore.executeAction(suggestionId, actionIndex)
}

async function toggleRule(rule: DisposalRule) {
  await disposalStore.updateRule(rule.id, { enabled: !rule.enabled })
}

async function handleDeleteRule(id: string) {
  await disposalStore.deleteRule(id)
}

async function handleCreateRule() {
  if (!newRule.value.name) return
  await disposalStore.createRule({
    name: newRule.value.name,
    description: newRule.value.description,
    priority: newRule.value.priority,
    conditions: { alertLevel: ['warning', 'critical', 'emergency'] },
    actions: [{ type: 'acknowledge', label: '确认告警', params: {}, order: 0 }],
    enabled: true
  })
  newRule.value = { name: '', description: '', priority: 'medium' }
}

function priorityLabel(p: string) {
  const map: Record<string, string> = { critical: '紧急', high: '高', medium: '中', low: '低' }
  return map[p] || p
}

function statusLabel(s: string) {
  const map: Record<string, string> = { pending: '待处理', accepted: '已采纳', executed: '已执行', rejected: '已忽略', expired: '已过期' }
  return map[s] || s
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

void disconnect
</script>

<style scoped>
.disposal-page { padding: 20px; max-width: 1200px; margin: 0 auto; }
.page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
.page-header h1 { color: #fff; font-size: 20px; margin: 0; }
.header-actions { display: flex; gap: 10px; }
.filter-select { background: #1e1e2e; color: #ccc; border: 1px solid rgba(255,255,255,0.15); padding: 6px 12px; border-radius: 5px; }
.btn-rules { background: transparent; border: 1px solid #4fc3f7; color: #4fc3f7; padding: 6px 14px; border-radius: 5px; cursor: pointer; font-size: 13px; }

.critical-banner { background: rgba(211,47,47,0.15); border: 1px solid #D32F2F; border-radius: 6px; padding: 10px 16px; color: #F44336; font-size: 14px; font-weight: 600; margin-bottom: 16px; }

.suggestions-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(360px, 1fr)); gap: 14px; }
.suggestion-card { background: #1e1e2e; border-radius: 8px; padding: 16px; border: 1px solid rgba(255,255,255,0.06); transition: border-color 0.2s; }
.suggestion-card.priority-critical { border-left: 3px solid #D32F2F; }
.suggestion-card.priority-high { border-left: 3px solid #FF9800; }
.suggestion-card.priority-medium { border-left: 3px solid #2196F3; }
.suggestion-card.priority-low { border-left: 3px solid #9E9E9E; }
.card-header { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.priority-badge { font-size: 11px; padding: 2px 6px; border-radius: 3px; font-weight: 600; }
.priority-badge.priority-critical { background: rgba(211,47,47,0.2); color: #F44336; }
.priority-badge.priority-high { background: rgba(255,152,0,0.2); color: #FF9800; }
.priority-badge.priority-medium { background: rgba(33,150,243,0.2); color: #2196F3; }
.priority-badge.priority-low { background: rgba(158,158,158,0.2); color: #9E9E9E; }
.status-badge { font-size: 11px; padding: 2px 6px; border-radius: 3px; background: rgba(79,195,247,0.15); color: #4fc3f7; }
.status-badge.status-executed { background: rgba(76,175,80,0.15); color: #4CAF50; }
.status-badge.status-rejected { background: rgba(158,158,158,0.15); color: #9E9E9E; }
.card-time { margin-left: auto; color: #666; font-size: 11px; }
.card-title { color: #eee; font-size: 14px; margin: 0 0 6px; }
.card-desc { color: #888; font-size: 12px; margin: 0 0 10px; }

.historical-refs { margin-bottom: 10px; font-size: 12px; }
.ref-label { color: #888; }
.ref-item { display: inline-block; background: rgba(255,255,255,0.04); padding: 2px 6px; border-radius: 3px; color: #aaa; margin-left: 6px; }

.card-actions { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.action-btn { padding: 5px 12px; border-radius: 4px; font-size: 12px; border: 1px solid rgba(79,195,247,0.4); background: rgba(79,195,247,0.08); color: #4fc3f7; cursor: pointer; }
.action-btn:hover { background: rgba(79,195,247,0.2); }
.card-controls { display: flex; gap: 6px; margin-left: auto; }
.btn-accept { background: rgba(76,175,80,0.15); border: 1px solid #4CAF50; color: #4CAF50; padding: 4px 10px; border-radius: 4px; font-size: 11px; cursor: pointer; }
.btn-reject { background: transparent; border: 1px solid rgba(255,255,255,0.15); color: #888; padding: 4px 10px; border-radius: 4px; font-size: 11px; cursor: pointer; }
.executed-info { color: #4CAF50; font-size: 12px; }
.empty-state { grid-column: 1/-1; text-align: center; color: #666; padding: 60px; }

.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); z-index: 1000; display: flex; align-items: center; justify-content: center; }
.modal-content { background: #1e1e2e; border: 1px solid rgba(255,255,255,0.1); border-radius: 10px; padding: 24px; min-width: 500px; max-width: 700px; max-height: 80vh; overflow-y: auto; }
.modal-large { width: 600px; }
.modal-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
.modal-header h3 { color: #fff; margin: 0; }
.btn-close { background: none; border: none; color: #888; font-size: 22px; cursor: pointer; }

.rules-list { margin-bottom: 20px; }
.rule-item { padding: 12px; border-bottom: 1px solid rgba(255,255,255,0.05); }
.rule-info { display: flex; align-items: center; gap: 8px; }
.rule-name { color: #eee; font-size: 14px; }
.rule-priority { font-size: 11px; padding: 1px 6px; border-radius: 3px; }
.rule-status { font-size: 11px; color: #4CAF50; }
.rule-status.disabled { color: #888; }
.rule-desc { color: #888; font-size: 12px; margin: 4px 0; }
.rule-actions { display: flex; gap: 6px; }
.btn-sm { padding: 3px 8px; border-radius: 3px; font-size: 11px; background: transparent; border: 1px solid rgba(255,255,255,0.15); color: #ccc; cursor: pointer; }
.btn-danger { border-color: #F44336; color: #F44336; }

.add-rule-section { border-top: 1px solid rgba(255,255,255,0.08); padding-top: 16px; }
.add-rule-section h4 { color: #ccc; margin: 0 0 10px; font-size: 14px; }
.form-row { display: flex; gap: 8px; margin-bottom: 8px; }
.form-row input, .form-row select { flex: 1; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.15); border-radius: 5px; padding: 8px; color: #eee; font-size: 13px; }
.full-width { width: 100%; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.15); border-radius: 5px; padding: 8px; color: #eee; font-size: 13px; margin-bottom: 10px; box-sizing: border-box; }
.btn-confirm { background: #4fc3f7; color: #000; border: none; padding: 8px 18px; border-radius: 5px; cursor: pointer; font-weight: 600; }
</style>
