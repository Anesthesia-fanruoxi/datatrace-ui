<template>
  <div class="taskmonitor-page">
    <!-- Loading State -->
    <div v-if="store.loading" class="loading-state">
      <div class="loading-spinner"></div>
      <span>加载中...</span>
    </div>

    <!-- Error State -->
    <div v-if="store.error" class="error-state">
      <span class="error-icon">⚠</span>
      <span>{{ store.error }}</span>
      <button @click="store.fetchList()">重试</button>
    </div>

    <!-- Main Content: Left + Right -->
    <div class="main-content" v-if="!store.loading">
      <!-- Left Panel: Task Cards -->
      <div class="left-panel">
        <div class="panel-box">
          <div class="panel-header">
            <span class="panel-header-title">任务列表</span>
            <span class="panel-header-count">{{ store.tasks.length }} 个</span>
          </div>
          <div class="task-list">
            <div
              class="task-card"
              v-for="task in store.tasks"
              :key="task.id"
              :class="{ active: selectedTaskId === task.id }"
              @click="selectTask(task)"
            >
              <span class="mode-badge" :class="task.sync_mode">
                {{ getModeText(task.sync_mode) }}
              </span>
              <div class="task-card-header">
                <span class="task-name">{{ task.name }}</span>
                <span class="status-badge" :class="task.status">
                  {{ getStatusText(task.status) }}
                </span>
              </div>
              <div class="task-card-meta">
                <span class="meta-item mono">{{ formatTime(task.updated_at) }}</span>
              </div>
            </div>

            <div v-if="store.tasks.length === 0" class="empty-state">
              <span class="empty-icon">📊</span>
              <span class="empty-text">暂无任务</span>
              <router-link to="/task-config" class="btn-primary">去创建任务</router-link>
            </div>
          </div>
        </div>
      </div>

      <!-- Right Panel -->
      <div class="right-panel">
        <!-- No Selection -->
        <div v-if="!selectedTask" class="no-selection">
          <span class="no-selection-text">选择一个任务查看详情</span>
        </div>

        <template v-if="selectedTask">
          <LiveProgress :tasks="[selectedTask]" />
          <!-- Top: Task Control -->
          <div class="control-box panel-box">
            <div class="panel-header">
              <div class="detail-title">
                <span class="mode-badge small" :class="selectedTask.sync_mode">
                  {{ getModeText(selectedTask.sync_mode) }}
                </span>
                <h3 class="detail-name">{{ selectedTask.name }}</h3>
                <span class="status-badge" :class="selectedTask.status">
                  {{ getStatusText(selectedTask.status) }}
                </span>
              </div>
              <div class="detail-actions">
                <button
                  v-if="!['running','paused'].includes(selectedTask.status)"
                  class="btn-action start"
                  @click="startTask(selectedTask.id)"
                >▶ 启动</button>
                <button v-if="selectedTask.sync_mode === 'full' && selectedTask.status === 'running'" class="btn-action" @click="changePause(selectedTask.id, 'pause')">暂停</button>
                <button v-if="selectedTask.status === 'paused'" class="btn-action start" @click="changePause(selectedTask.id, 'resume')">继续</button>
                <button v-if="['running','paused'].includes(selectedTask.status)" class="btn-action stop" @click="stopTask(selectedTask.id)">停止</button>
                <span
                  v-if="selectedTask.status === 'running'"
                  class="running-indicator"
                >
                  <span class="running-dot"></span>{{ selectedTask.current_step?.startsWith('recovering') ? '正在恢复，等待数据库就绪' : '运行中' }}
                </span>
              </div>
            </div>
            <div class="control-body">
              <div class="metrics-row">
                <div class="metric-card">
                  <span class="metric-label">表进度</span>
                  <span class="metric-value">{{ completedTableCount }} / {{ tableNames.length }}</span>
                </div>
                <div class="metric-card">
                  <span class="metric-label">状态</span>
                  <span class="metric-value" :class="selectedTask.status">{{ getStatusText(selectedTask.status) }}</span>
                </div>
              </div>

              <p v-if="selectedTask.sync_mode !== 'full'" class="sync-counters">
                本次各目标合计已写入 {{ counters.applied }} 行，跳过 {{ counters.skipped }} 行
              </p>
              <!-- 步骤条 -->
              <div class="step-bar" v-if="stepList.length > 0">
                <div
                  class="step-item"
                  v-for="(step, idx) in stepList"
                  :key="step.key"
                  :class="[stepStatusMap.get(step.key) || 'pending', { 'is-last': idx === stepList.length - 1 }]"
                >
                  <div class="step-dot">
                    <span v-if="stepStatusMap.get(step.key) === 'completed'" class="step-check">✓</span>
                    <span v-else-if="stepStatusMap.get(step.key) === 'running'" class="step-spinner"></span>
                    <span v-else class="step-num">{{ idx + 1 }}</span>
                  </div>
                  <span class="step-label">{{ step.label }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Bottom: Details (left) + Logs (right) -->
          <div class="bottom-split">
            <!-- Left: Task Details -->
            <div class="detail-panel">
              <div class="panel-header">
                <span class="panel-header-title">任务详情</span>
                <span class="panel-header-count">{{ tableNames.length }} 张表</span>
              </div>
              <div class="detail-scroll">
                <div class="table-list" v-if="tableNames.length > 0">
                  <div
                    class="table-item"
                    v-for="(name, idx) in tableNames"
                    :key="idx"
                  >
                    <span class="table-item-icon" :class="getTableState(name)">
                      {{ getTableIcon(name) }}
                    </span>
                    <span class="table-item-name mono" :title="name">{{ name.slice(0, 8) }} · {{ name.slice(name.indexOf('/') + 1) }}</span>
                    <span class="table-item-status" :class="getTableState(name)">
                      {{ getTableStatusText(name) }}
                    </span>
                  </div>
                </div>
                <div v-else class="detail-empty">暂无表信息</div>
              </div>
            </div>

            <!-- Right: Logs -->
            <div class="log-panel">
              <div class="panel-header">
                <span class="panel-header-title">运行日志</span>
                <span class="panel-header-count">{{ logs.length }} 条</span>
              </div>
              <div class="log-content">
                <div
                  class="log-entry"
                  v-for="(log, idx) in logs"
                  :key="idx"
                >
                  <span class="log-time mono">{{ log.time }}</span>
                  <span class="log-level" :class="log.level">{{ log.level }}</span>
                  <span class="log-category" v-if="log.category">{{ log.category }}</span>
                  <span class="log-message">{{ log.message }}</span>
                </div>
                <div v-if="logs.length === 0" class="log-empty">
                  暂无日志
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import LiveProgress from '@/components/LiveProgress.vue'
import { useRoute } from 'vue-router'
import { useTaskStore } from '@/stores/task'
import { taskApi } from '@/api/task'
import type { SyncTask } from '@/types'
import { confirmDialog, toastMessage } from '@/utils/dialog'

const route = useRoute()
const store = useTaskStore()
const selectedTaskId = ref<string | null>(null)
const logs = ref<Array<{ time: string; level: string; category: string; message: string }>>([])

const selectedTask = computed(() =>
  store.tasks.find(t => t.id === selectedTaskId.value) || null
)

const counters = ref({ applied: 0, skipped: 0 })
const progress = computed(() =>
  selectedTaskId.value ? store.currentProgress : null
)

// 已完成表数（任务结束时直接显示总数）
const completedTableCount = computed(() => {
  const status = selectedTask.value?.status
  if (status === 'completed') return tableNames.value.length
  let count = 0
  for (const [, s] of tableStatusMap.value) {
    if (s === 'completed') count++
  }
  return count
})

// ─── 步骤状态追踪 ───
const stepStatusMap = ref<Map<string, string>>(new Map()) // step → status

// 根据同步模式生成步骤列表
const stepList = computed(() => {
  const mode = selectedTask.value?.sync_mode
  if (mode === 'full') {
    return [
      { key: 'initialize', label: '初始化' },
      { key: 'create_structure', label: '创建库表' },
      { key: 'sync_data', label: '同步数据' },
      { key: 'completed', label: '完成' }
    ]
  }
  if (mode === 'incremental' || mode === 'full_incremental') {
    return [
      { key: 'initialize', label: '初始化' },
      { key: 'create_structure', label: '创建库表' },
      { key: 'sync_data', label: '同步数据' },
      { key: 'incremental', label: '增量同步中' }
    ]
  }
  return []
})

// ─── 表状态追踪（SSE table_status 事件驱动）───
const tableStatusMap = ref<Map<string, string>>(new Map()) // targetTable → status

// 从配置中提取表名列表（兼容新旧格式：targets[].database_mappings 与旧 database_mappings）
const tableNames = computed(() => {
  const task = selectedTask.value
  if (!task?.config) return []
  const cfg = typeof task.config === 'string' ? JSON.parse(task.config) : task.config
  const names: string[] = []
  const collect = (mappings: any[] | undefined, id = task.target_id) => {
    if (!mappings) return
    for (const db of mappings) {
      for (const t of (db.tables || [])) {
        if (t.selected === false) continue
        names.push(`${id}/${db.target_db}.${t.target_table || t.source_table}`)
      }
    }
  }
  if (Array.isArray(cfg?.targets) && cfg.targets.length > 0) {
    for (const tgt of cfg.targets) collect(tgt.database_mappings, tgt.target_id)
  } else {
    collect(cfg?.database_mappings)
  }
  return names
})

function getTableState(name: string): string {
  const status = tableStatusMap.value.get(name) ?? tableStatusMap.value.get(name.split('.').pop() || '')
  if (status === 'completed') return 'completed'
  if (status === 'failed') return 'failed'
  if (selectedTask.value?.status === 'running') return 'running'
  return 'pending'
}

function getTableIcon(name: string): string {
  const state = getTableState(name)
  if (state === 'completed') return '✅'
  if (state === 'failed') return '❌'
  if (state === 'running') return '⏳'
  return '⚪'
}

function getTableStatusText(name: string): string {
  const state = getTableState(name)
  if (state === 'completed') return '已完成'
  if (state === 'failed') return '失败'
  if (state === 'running') return '等待中'
  return '等待中'
}

// SSE 连接
let eventSource: EventSource | null = null

function connectSSE(taskId: string) {
  closeSSE()
  eventSource = new EventSource(`/api/v1/sse?task_id=${taskId}&topics=logs,table_status,step_status,detail,incremental`)

  eventSource.addEventListener('incremental_stats', (e: MessageEvent) => {
    if (selectedTaskId.value !== taskId) return
    const data = JSON.parse(e.data)
    counters.value = { applied: data.events_processed, skipped: data.events_failed }
  })

  // 日志事件
  eventSource.addEventListener('log', (e: MessageEvent) => {
    try {
      const log = JSON.parse(e.data)
      logs.value.push({
        time: log.time || new Date().toLocaleTimeString(),
        level: log.level || 'INFO',
        category: log.category || '',
        message: log.message || ''
      })
      scrollLogToBottom()
    } catch (err) {
      console.error('解析日志数据失败', err)
    }
  })

  // 表状态事件
  eventSource.addEventListener('table_status', (e: MessageEvent) => {
    try {
      const data = JSON.parse(e.data)
      if (data.target_table && data.status) {
        tableStatusMap.value.set(data.target_table, data.status)
        tableStatusMap.value = new Map(tableStatusMap.value)
      }
    } catch (err) {
      console.error('解析表状态数据失败', err)
    }
  })

  // 步骤状态事件
  eventSource.addEventListener('step_status', (e: MessageEvent) => {
    try {
      const data = JSON.parse(e.data)
      if (data.step && data.status) {
        stepStatusMap.value.set(data.step, data.status)
        stepStatusMap.value = new Map(stepStatusMap.value)
      }
    } catch (err) {
      console.error('解析步骤状态数据失败', err)
    }
  })

  // 任务详情事件（状态变更、完成/失败）
  eventSource.addEventListener('task_detail', (e: MessageEvent) => {
    try {
      const data = JSON.parse(e.data)
      if (data.task_id) {
        store.fetchList()
        // 任务结束时重新加载表状态，补齐可能丢失的 SSE 事件
        if (data.config_changed || data.status === 'completed' || data.status === 'failed') {
          loadTableStatus(data.task_id)
          loadStepStatus(data.task_id)
        }
      }
    } catch (err) {
      console.error('解析任务详情数据失败', err)
    }
  })

  eventSource.onerror = () => {
    // SSE 会自动重连
  }
}

function closeSSE() {
  if (eventSource) {
    eventSource.close()
    eventSource = null
  }
}

function scrollLogToBottom() {
  setTimeout(() => {
    const el = document.querySelector('.log-content')
    if (el) {
      el.scrollTop = el.scrollHeight
    }
  }, 50)
}

onMounted(async () => {
  await store.fetchList()
  await store.fetchStats()

  // 支持从任务配置页跳转过来自动选中指定任务
  const taskId = route.query.taskId as string
  if (taskId) {
    const target = store.tasks.find(t => t.id === taskId)
    if (target) {
      selectTask(target)
      return
    }
  }

  if (store.tasks.length > 0) {
    selectTask(store.tasks[0])
  }
})

onUnmounted(() => {
  closeSSE()
})

function selectTask(task: SyncTask) {
  selectedTaskId.value = task.id
  const applied = task.incremental_events_applied ?? 0
  counters.value = { applied, skipped: (task.incremental_events_total ?? 0) - applied }
  logs.value = []
  tableStatusMap.value = new Map()
  stepStatusMap.value = new Map()
  loadLogs(task.id)
  loadTableStatus(task.id)
  loadStepStatus(task.id)
  connectSSE(task.id)
}

async function loadTableStatus(taskId: string) {
  try {
    const res = await taskApi.getTableStatus(taskId)
    if (selectedTaskId.value === taskId && res.data.code === 200 && res.data.data) {
      const data = res.data.data
      const map = new Map<string, string>()
      for (const [table, status] of Object.entries(data)) {
        map.set(table, status as string)
      }
      tableStatusMap.value = map
    }
  } catch (err) {
    console.error('加载表状态失败', err)
  }
}

async function loadStepStatus(taskId: string) {
  try {
    const res = await taskApi.getStepStatus(taskId)
    if (selectedTaskId.value === taskId && res.data.code === 200 && res.data.data) {
      const data = res.data.data
      const map = new Map<string, string>()
      for (const [step, status] of Object.entries(data)) {
        map.set(step, status as string)
      }
      stepStatusMap.value = map
    }
  } catch (err) {
    console.error('加载步骤状态失败', err)
  }
}

async function loadLogs(taskId: string) {
  try {
    const res = await taskApi.getLogs(taskId)
    if (res.data.code === 200 && Array.isArray(res.data.data)) {
      const restLogs = res.data.data
      if (restLogs.length > 0) {
        logs.value = mergeLogs(restLogs, logs.value)
        scrollLogToBottom()
      }
    }
  } catch (err) {
    console.error('加载日志失败', err)
  }
}

// 合并 REST 历史日志和 SSE 实时日志（去重，按时间排序）
function mergeLogs(restLogs: any[], sseLogs: any[]): any[] {
  const seen = new Set<string>()
  const merged: any[] = []
  for (const l of [...restLogs, ...sseLogs]) {
    const key = `${l.time}|${l.message}`
    if (!seen.has(key)) {
      seen.add(key)
      merged.push(l)
    }
  }
  return merged
}

async function startTask(id: string) {
  try {
    logs.value = []
    tableStatusMap.value = new Map()
    stepStatusMap.value = new Map()
    counters.value = { applied: 0, skipped: 0 }
    await store.startTask(id)
    // SSE 已在推送，2秒后补充加载一次
    setTimeout(() => {
      loadLogs(id)
      loadTableStatus(id)
      loadStepStatus(id)
    }, 2000)
  } catch (err) {
    toastMessage('启动任务失败', 'error')
  }
}

async function changePause(id: string, action: 'pause' | 'resume') {
  try {
    const res = await taskApi[action](id)
    if (res.data.code !== 200) throw new Error()
    await store.fetchList()
  } catch {
    toastMessage(action === 'pause' ? '暂停失败' : '恢复失败', 'error')
  }
}

async function stopTask(id: string) {
  const ok = await confirmDialog('确定要停止这个任务吗？', '确认停止', { type: 'warning' })
  if (!ok) return
  try {
    await store.stopTask(id)
    toastMessage('任务已停止', 'success')
  } catch (err) {
    toastMessage('停止任务失败', 'error')
  }
}

function getModeText(mode: string) {
  const map: Record<string, string> = {
    full: '全量',
    incremental: '增量',
    full_incremental: '全量+增量'
  }
  return map[mode] || mode
}

function getStatusText(status: string) {
  const map: Record<string, string> = {
    idle: '空闲',
    running: '运行中',
    stopped: '已停止',
    paused: '已暂停',
    completed: '已完成',
    failed: '失败'
  }
  return map[status] || status
}

function formatTime(time: string) {
  if (!time) return '-'
  return new Date(time).toLocaleString()
}
</script>

<style scoped>
.taskmonitor-page {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

/* Loading & Error */
.loading-state, .error-state {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 20px;
  background: var(--bg-card);
  border: 1px solid var(--border-default);
  border-radius: 8px;
  color: var(--text-secondary);
}
.error-state { color: var(--critical-red); }

.loading-spinner {
  width: 16px; height: 16px;
  border: 2px solid var(--border-default);
  border-top-color: var(--violet-500);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* ─── Main Content: Left + Right ─── */
.main-content {
  display: flex;
  gap: 16px;
  flex: 1;
  min-height: 0;
}

/* ─── Left Panel: Task Cards ─── */
.left-panel {
  width: 240px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 0;
  min-height: 0;
}

.panel-title-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 16px;
  background: var(--bg-panel-subtle);
  border-bottom: 1px solid var(--border-default);
  flex-shrink: 0;
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-tertiary);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  font-family: var(--font-mono);
}
.panel-count {
  font-size: 10px;
  color: var(--text-disabled);
  font-family: var(--font-mono);
}

.task-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-y: auto;
  flex: 1;
  padding: 8px;
}

.task-card {
  position: relative;
  padding: 14px 16px;
  padding-left: 60px;
  border-radius: 8px;
  border: 1px solid var(--border-default);
  background: var(--bg-card);
  cursor: pointer;
  transition: all 0.15s;
  flex-shrink: 0;
}
.task-card:hover { background: var(--bg-hover); border-color: var(--border-default); }
.task-card.active {
  border-color: var(--violet-500);
  background: var(--violet-500-bg);
}

/* Mode badge (in card, absolute left) */
.mode-badge {
  position: absolute;
  top: 50%;
  left: 12px;
  transform: translateY(-50%);
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.5px;
  white-space: nowrap;
}
.mode-badge.full { background: var(--info-blue-bg); color: var(--info-blue); }
.mode-badge.incremental { background: var(--healthy-green-bg); color: var(--healthy-green); }
.mode-badge.full_incremental { background: var(--violet-500-bg); color: var(--violet-500); }

/* Mode badge inline (in detail header) */
.mode-badge.small {
  position: static;
  transform: none;
  flex-shrink: 0;
}

.task-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}
.task-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}
.task-card-meta {
  display: flex;
  gap: 8px;
  font-size: 11px;
  color: var(--text-tertiary);
}
.meta-separator { color: var(--text-disabled); }

.status-badge {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 500;
}
.status-badge.running { background: var(--healthy-green-bg); color: var(--healthy-green); }
.status-badge.idle { background: var(--text-disabled-bg); color: var(--text-tertiary); }
.status-badge.stopped { background: var(--text-disabled-bg); color: var(--text-tertiary); }
.status-badge.paused { background: var(--warning-yellow-bg); color: var(--warning-yellow); }
.status-badge.completed { background: var(--info-blue-bg); color: var(--info-blue); }
.status-badge.failed { background: var(--critical-red-bg); color: var(--critical-red); }

/* Empty State */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 60px 20px;
  color: var(--text-tertiary);
}
.empty-icon { font-size: 32px; }
.empty-text { font-size: 14px; }
.btn-primary {
  background: var(--violet-500); color: #fff; border: none;
  padding: 7px 16px; border-radius: 6px; font-size: 13px;
  font-weight: 500; cursor: pointer; text-decoration: none; display: inline-block;
}

/* ─── Right Panel ─── */
.right-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
}

/* Top: Control Box */
.control-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 16px;
}

/* Bottom: Detail + Log split */
.bottom-split {
  display: flex;
  gap: 12px;
  flex: 1;
  min-height: 0;
}

/* Bottom-left: Detail Panel */
.detail-panel {
  width: 50%;
  display: flex;
  flex-direction: column;
  min-height: 0;
  border: 1px solid var(--border-default);
  border-radius: 8px;
  background: var(--bg-card);
  overflow: hidden;
}
.detail-scroll {
  flex: 1;
  overflow-y: auto;
}
.detail-empty {
  padding: 40px;
  text-align: center;
  color: var(--text-tertiary);
  font-size: 13px;
}

/* Bottom-right: Log Panel */

.detail-title {
  display: flex;
  align-items: center;
  gap: 10px;
}
.detail-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  margin: 0;
}
.detail-actions { display: flex; gap: 8px; }

.btn-action {
  padding: 6px 16px; border-radius: 6px;
  font-size: 12px; font-weight: 500; cursor: pointer; border: none;
}
.sync-counters { font-size:13px; margin: 8px 0; }
.btn-action.stop { background: #b63c38; color: #fff; }
.btn-action.start { background: var(--healthy-green); color: #fff; }

/* Running Indicator */
.running-indicator {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 16px;
  font-size: 12px;
  font-weight: 600;
  color: var(--healthy-green);
  background: var(--healthy-green-bg);
  border-radius: 6px;
}
.running-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--healthy-green);
  animation: pulse 1.5s ease-in-out infinite;
}
@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }

/* Metrics */
.metrics-row {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
.metric-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 14px;
  background: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
}
.metric-label {
  font-size: 10px;
  color: var(--text-tertiary);
  font-family: var(--font-mono);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.metric-value {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
}

/* ─── Table List (Detail Panel) ─── */
.table-list {
  display: flex;
  flex-direction: column;
}
.table-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border-bottom: 1px solid var(--border-default);
  font-size: 12px;
}
.table-item:last-child { border-bottom: none; }
.table-item-icon {
  flex-shrink: 0;
  font-size: 12px;
  width: 18px;
  text-align: center;
}
.table-item-name {
  flex: 1;
  color: var(--text-primary);
  font-size: 12px;
}
.table-item-status {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 500;
}
.table-item-status.completed { color: var(--healthy-green); }
.table-item-status.failed { color: var(--critical-red); }
.table-item-status.running { color: var(--warning-yellow); }
.table-item-status.pending { color: var(--text-disabled); }

/* Progress Table (legacy, kept for reference) */
.progress-table {
  overflow: hidden;
}
.table-header {
  display: flex; align-items: center;
  padding: 8px 14px;
  background: var(--bg-panel-subtle);
  border-bottom: 1px solid var(--border-default);
  font-size: 10px; font-weight: 600;
  color: var(--text-tertiary);
  text-transform: uppercase; letter-spacing: 0.5px;
  font-family: var(--font-mono);
}
.table-row {
  display: flex; align-items: center;
  padding: 8px 14px;
  border-bottom: 1px solid var(--border-default);
  font-size: 12px;
}
.table-row:last-child { border-bottom: none; }
.col-table { width: 120px; color: var(--text-primary); }
.col-status { width: 70px; display: flex; align-items: center; gap: 4px; font-size: 11px; }
.col-progress { flex: 1; padding-right: 10px; }
.col-synced { width: 70px; font-family: var(--font-mono); color: var(--text-tertiary); font-size: 11px; }

.status-dot {
  width: 6px; height: 6px; border-radius: 50%;
  background: var(--text-disabled);
}
.status-dot.running {
  background: var(--healthy-green);
  animation: pulse 1.5s ease-in-out infinite;
}
@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }

.progress-bar {
  width: 100%; height: 4px;
  background: var(--border-default); border-radius: 2px; overflow: hidden;
}
.progress-fill {
  height: 100%; background: var(--violet-500);
  border-radius: 2px; transition: width 0.3s ease;
}

/* ─── Log Panel ─── */
.log-panel {
  width: 50%;
  display: flex;
  flex-direction: column;
  min-height: 0;
  border: 1px solid var(--border-default);
  border-radius: 8px;
  background: var(--bg-card);
  overflow: hidden;
}
/* ─── Panel Box (shared bordered container) ─── */
.panel-box {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border-default);
  border-radius: 8px;
  background: var(--bg-card);
  overflow: hidden;
  flex: 1;
  min-height: 0;
}

.panel-header {
  padding: 8px 16px;
  background: var(--bg-panel-subtle);
  border-bottom: 1px solid var(--border-default);
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-shrink: 0;
}
.panel-header-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-tertiary);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  font-family: var(--font-mono);
}
.panel-header-count {
  font-size: 10px;
  color: var(--text-disabled);
  font-family: var(--font-mono);
}
.log-content {
  padding: 8px 16px;
  overflow-y: auto;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-height: 0;
}
.log-entry {
  display: flex;
  gap: 8px;
  font-size: 11px;
  line-height: 1.6;
  flex-shrink: 0;
}
.log-time { color: var(--text-disabled); flex-shrink: 0; }
.log-level { font-weight: 600; flex-shrink: 0; width: 44px; }
.log-level.INFO { color: var(--info-blue); }
.log-level.WARN { color: var(--warning-yellow); }
.log-level.ERROR { color: var(--critical-red); }
.log-category {
  font-size: 10px; color: var(--text-disabled);
  flex-shrink: 0; min-width: 60px;
  font-family: var(--font-mono);
}
.log-message { color: var(--text-secondary); }
.log-empty {
  color: var(--text-tertiary); font-size: 12px;
  text-align: center; padding: 20px;
}

/* No Selection */
.no-selection {
  display: flex; align-items: center; justify-content: center;
  flex: 1;
  background: var(--bg-card);
  border: 1px solid var(--border-default);
  border-radius: 8px;
}
.no-selection-text { color: var(--text-tertiary); font-size: 14px; }

/* Step Bar */
.step-bar {
  display: flex;
  padding: 12px 16px 4px;
  border-top: 1px solid var(--border-default);
  margin-top: 8px;
  position: relative;
}
.step-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  position: relative;
}
/* 连接线（伪元素，从当前点到下一个点的中间线） */
.step-item:not(.is-last)::after {
  content: '';
  position: absolute;
  top: 12px;
  left: calc(50% + 14px);
  right: calc(-50% + 14px);
  height: 2px;
  background: var(--border-default);
}
.step-dot {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  flex-shrink: 0;
  border: 2px solid var(--border-default);
  background: var(--bg-card);
  color: var(--text-tertiary);
  position: relative;
  z-index: 1;
}
.step-label {
  font-size: 11px;
  color: var(--text-tertiary);
  white-space: nowrap;
}
/* 步骤状态样式 */
.step-item.completed .step-dot {
  background: var(--healthy-green);
  border-color: var(--healthy-green);
  color: #fff;
}
.step-item.completed::after { background: var(--healthy-green); }
.step-item.completed .step-label { color: var(--healthy-green); }

.step-item.running .step-dot {
  background: var(--warning-yellow);
  border-color: var(--warning-yellow);
  color: #fff;
}
.step-item.running .step-label { color: var(--warning-yellow); font-weight: 600; }

.step-item.failed .step-dot {
  background: var(--critical-red);
  border-color: var(--critical-red);
  color: #fff;
}
.step-item.failed .step-label { color: var(--critical-red); }

.step-item.skipped .step-dot {
  background: var(--text-disabled);
  border-color: var(--text-disabled);
  color: #fff;
}
.step-item.skipped .step-label { color: var(--text-disabled); }

.step-check { font-size: 13px; }
.step-spinner {
  width: 10px;
  height: 10px;
  border: 2px solid rgba(255,255,255,0.3);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}
</style>
