<template>
  <div class="taskconfig-page">
    <!-- Header -->
    <div class="page-header">
      <div class="header-left">
        <h2 class="page-title">任务配置</h2>
        <p class="page-sub">管理数据同步任务</p>
      </div>
      <div class="header-right">
        <button class="btn-primary" @click="showWizard = true">+ 新建任务</button>
      </div>
    </div>

    <LiveProgress :tasks="store.tasks" @changed="store.fetchList()" />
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

    <!-- Table -->
    <div class="data-table" v-if="!store.loading">
      <div class="table-header">
        <span class="col-name">任务名称</span>
        <span class="col-mode">模式</span>
        <span class="col-flow">源 → 目标</span>
        <span class="col-status">状态</span>
        <span class="col-updated">更新时间</span>
        <span class="col-actions">操作</span>
      </div>

      <div v-if="store.tasks.length === 0" class="table-empty">
        暂无同步任务，点击"新建任务"创建
      </div>

      <div
        class="table-row"
        v-for="task in store.tasks"
        :key="task.id"
      >
        <span class="col-name">{{ task.name }}</span>
        <span class="col-mode">
          <span class="mode-badge" :class="task.sync_mode">
            {{ getModeText(task.sync_mode) }}
          </span>
        </span>
        <span class="col-flow">
          <span class="flow-text">{{ getSourceName(task.source_id) }}</span>
          <span class="flow-arrow">→</span>
          <span class="flow-text">{{ getTargetDisplay(task) }}</span>
        </span>
        <span class="col-status">
          <span class="status-badge" :class="task.status">
            {{ getStatusText(task.status) }}
          </span>
        </span>
        <span class="col-updated mono">{{ formatTime(task.updated_at) }}</span>
        <span class="col-actions">
          <span class="action-link" @click="viewTask(task)">查看</span>
          <span v-if="task.status !== 'paused' && (task.status !== 'running' || task.sync_mode !== 'full')" class="action-link" @click="editTask(task)">{{ task.status === 'running' ? '在线调整' : '编辑' }}</span>
          <span
            v-if="task.status === 'stopped' || task.status === 'completed' || task.status === 'failed'"
            class="action-link start"
            @click="startTask(task.id)"
          >启动</span>
          <span
            v-if="task.status === 'running' || task.status === 'paused'"
            class="action-link danger"
            @click="stopTask(task.id)"
          >停止</span>
          <span class="action-link danger" @click="deleteTask(task)">删除</span>
        </span>
      </div>
    </div>

    <!-- Wizard Modal -->
    <TaskWizard
      v-if="showWizard"
      :editData="editingTask"
      @close="closeWizard"
      @saved="onTaskSaved"
    />

    <!-- View Detail Modal -->
    <div class="detail-overlay" v-if="viewingTask" @click.self="closeDetail">
      <div class="detail-card">
        <div class="detail-card-header">
          <div class="detail-title">
            <h3>{{ viewingTask.name }}</h3>
            <span class="status-badge" :class="viewingTask.status">
              {{ getStatusText(viewingTask.status) }}
            </span>
          </div>
          <span class="detail-close" @click="closeDetail">✕</span>
        </div>

        <div class="detail-card-body">
          <!-- Basic Info -->
          <div class="detail-section">
            <div class="section-title">基本信息</div>
            <div class="section-grid">
              <div class="info-row">
                <span class="info-label">任务名称</span>
                <span class="info-value">{{ viewingTask.name }}</span>
              </div>
              <div class="info-row">
                <span class="info-label">同步模式</span>
                <span class="info-value mode-tag" :class="viewingTask.sync_mode">
                  {{ getModeText(viewingTask.sync_mode) }}
                </span>
              </div>
              <div class="info-row">
                <span class="info-label">源数据源</span>
                <span class="info-value mono">{{ getSourceName(viewingTask.source_id) }}</span>
              </div>
              <div class="info-row">
                <span class="info-label">目标数据源</span>
                <span class="info-value mono">{{ getTargetName(viewingTask.target_id) }}</span>
              </div>
              <div class="info-row">
                <span class="info-label">创建时间</span>
                <span class="info-value mono">{{ formatFullTime(viewingTask.created_at) }}</span>
              </div>
              <div class="info-row">
                <span class="info-label">更新时间</span>
                <span class="info-value mono">{{ formatFullTime(viewingTask.updated_at) }}</span>
              </div>
            </div>
          </div>

          <!-- Database Mappings -->
          <div class="detail-section" v-if="parsedConfig && parsedConfig.database_mappings && parsedConfig.database_mappings.length > 0">
            <div class="section-title">库表映射</div>
            <div class="db-mapping-list">
              <div class="db-mapping-item" v-for="(db, idx) in parsedConfig.database_mappings" :key="idx">
                <div class="db-mapping-header">
                  <span class="db-arrow">🗄 {{ db.source_db }} → {{ db.target_db }}</span>
                  <span class="db-badge" v-if="db.target_db !== db.source_db">已改名</span>
                </div>
                <div class="table-mapping-list">
                  <span
                    class="table-tag"
                    v-for="(tbl, tIdx) in (db.tables || []).filter(t => t.selected)"
                    :key="tIdx"
                  >
                    {{ tbl.source_table }} → {{ tbl.target_table }}
                    <span class="field-count" v-if="tbl.columns && tbl.columns.length > 0">({{ tbl.columns.length }}字段)</span>
                    <span class="field-count" v-else>(全部字段)</span>
                  </span>
                </div>
              </div>
            </div>
          </div>

          <!-- Sync Config -->
          <div class="detail-section" v-if="parsedConfig">
            <div class="section-title">同步配置</div>
            <div class="section-grid">
              <div class="info-row" v-if="parsedConfig.sync_config?.table_exists_strategy">
                <span class="info-label">初始化方式</span>
                <span class="info-value">{{ getInitModeText(parsedConfig.sync_config.table_exists_strategy) }}</span>
              </div>
              <div class="info-row" v-if="parsedConfig.sync_config?.error_strategy">
                <span class="info-label">遇错处理</span>
                <span class="info-value">{{ getErrorHandlingText(parsedConfig.sync_config.error_strategy) }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useTaskStore } from '@/stores/task'
import { useDatasourceStore } from '@/stores/datasource'
import LiveProgress from '@/components/LiveProgress.vue'
import TaskWizard from '@/components/TaskWizard/TaskWizard.vue'
import type { SyncTask } from '@/types'
import type { TaskConfig } from '@/types'
import { confirmDialog, toastMessage } from '@/utils/dialog'

const store = useTaskStore()
const router = useRouter()
const datasourceStore = useDatasourceStore()
const showWizard = ref(false)
const editingTask = ref<SyncTask | null>(null)
const viewingTask = ref<SyncTask | null>(null)

onMounted(async () => {
  await Promise.all([
    store.fetchList(),
    datasourceStore.fetchList()
  ])
})

function getSourceName(sourceId: string) {
  const ds = datasourceStore.datasources.find(d => d.id === sourceId)
  return ds ? ds.name : '未知'
}

function getTargetName(targetId: string) {
  const ds = datasourceStore.datasources.find(d => d.id === targetId)
  return ds ? ds.name : '未知'
}

function getTargetDisplay(task: any) {
  // 尝试从 config.targets 获取多目标
  let cfg = task.config
  if (typeof cfg === 'string') {
    try { cfg = JSON.parse(cfg) } catch { cfg = {} }
  }
  if (cfg?.targets?.length > 1) {
    const names = cfg.targets.map((t: any) => {
      const ds = datasourceStore.datasources.find(d => d.id === t.target_id)
      return ds ? ds.name : '未知'
    })
    return names.join(', ')
  }
  return getTargetName(task.target_id)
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
  const now = Date.now()
  const t = new Date(time).getTime()
  const diff = Math.floor((now - t) / 1000 / 60)
  if (diff < 1) return '刚刚'
  if (diff < 60) return `${diff} 分钟前`
  if (diff < 1440) return `${Math.floor(diff / 60)} 小时前`
  return `${Math.floor(diff / 1440)} 天前`
}

const parsedConfig = computed<TaskConfig | null>(() => {
  if (!viewingTask.value) return null
  const raw = viewingTask.value.config
  if (!raw) return null
  try {
    if (typeof raw === 'string') {
      return JSON.parse(raw) as TaskConfig
    }
    return raw as unknown as TaskConfig
  } catch {
    return null
  }
})

async function viewTask(task: SyncTask) {
  // 先从后端获取完整数据（列表数据可能不完整）
  const fullTask = await store.fetchOne(task.id)
  viewingTask.value = fullTask || task
}

function closeDetail() {
  viewingTask.value = null
}

function formatFullTime(time: string) {
  if (!time) return '-'
  const d = new Date(time)
  return d.toLocaleString('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  })
}

function getInitModeText(mode: string) {
  const map: Record<string, string> = {
    drop: 'DROP（删表重建）',
    truncate: 'TRUNCATE（清空数据）',
    delete: 'DELETE（逐行删除）',
    append: 'APPEND（追加写入）',
    structure_only: 'STRUCTURE_ONLY（仅结构）'
  }
  return map[mode] || mode
}

function getErrorHandlingText(mode: string) {
  return mode === 'skip' ? '跳过错误' : '停止任务'
}

function editTask(task: SyncTask) {
  editingTask.value = task
  showWizard.value = true
}

async function startTask(id: string) {
  try {
    await store.startTask(id)
    toastMessage('任务已启动，正在跳转监控...', 'success')
    router.push({ path: '/taskmonitor', query: { taskId: id } })
  } catch (err: any) {
    toastMessage(err.response?.data?.message || '启动任务失败', 'error')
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

async function deleteTask(task: SyncTask) {
  const ok = await confirmDialog(`确定要删除任务「${task.name}」吗？删除后无法恢复。`, '确认删除', { type: 'warning', confirmText: '删除' })
  if (!ok) return
  try {
    await store.remove(task.id)
    toastMessage('任务已删除', 'success')
  } catch (err) {
    toastMessage('删除任务失败', 'error')
  }
}

function closeWizard() {
  showWizard.value = false
  editingTask.value = null
}

async function onTaskSaved() {
  showWizard.value = false
  editingTask.value = null
  await store.fetchList()
}
</script>

<style scoped>
.taskconfig-page {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: calc(100vh - var(--top-bar-height));
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-left { display: flex; flex-direction: column; gap: 4px; }
.page-title { font-size: 18px; font-weight: 600; color: var(--text-primary); margin: 0; }
.page-sub { font-size: 12px; color: var(--text-tertiary); margin: 0; }

.header-right { display: flex; gap: 8px; }

.btn-primary {
  background: var(--violet-500);
  color: #fff;
  border: none;
  padding: 7px 16px;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}

.btn-primary:hover { background: var(--violet-600); }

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
  width: 16px;
  height: 16px;
  border: 2px solid var(--border-default);
  border-top-color: var(--violet-500);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Table */
.data-table {
  background: var(--bg-card);
  border: 1px solid var(--border-default);
  border-radius: 8px;
  overflow: hidden;
}

.table-header {
  display: flex;
  align-items: center;
  padding: 10px 16px;
  background: rgba(38, 38, 42, 0.5);
  border-bottom: 1px solid var(--border-default);
  font-size: 10px;
  font-weight: 600;
  color: var(--text-tertiary);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  font-family: var(--font-mono);
}

.table-row {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border-default);
  font-size: 12px;
}

.table-row:last-child { border-bottom: none; }
.table-row:hover { background: rgba(255, 255, 255, 0.02); }

.table-empty {
  padding: 40px;
  text-align: center;
  color: var(--text-tertiary);
  font-size: 13px;
}

.col-name { width: 200px; color: var(--text-primary); font-weight: 500; }
.col-mode { width: 100px; }
.col-flow { width: 300px; display: flex; align-items: center; gap: 6px; }
.col-status { width: 100px; }
.col-updated { width: 120px; font-family: var(--font-mono); color: var(--text-tertiary); }
.col-actions { flex: 1; text-align: right; }

.flow-text { color: var(--text-secondary); }
.flow-arrow { color: var(--info-blue); font-weight: 600; }

.mode-badge {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 500;
  font-family: var(--font-mono);
}

.mode-badge.full { background: var(--info-blue-bg); color: var(--info-blue); }
.mode-badge.incremental { background: var(--violet-500-bg); color: var(--violet-500); }
.mode-badge.full_incremental { background: var(--warning-yellow-bg); color: var(--warning-yellow); }

.status-badge {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 500;
}

.status-badge.idle { background: var(--text-disabled-bg); color: var(--text-tertiary); }
.status-badge.running { background: var(--healthy-green-bg); color: var(--healthy-green); }
.status-badge.stopped { background: var(--text-disabled-bg); color: var(--text-tertiary); }
.status-badge.paused { background: var(--warning-yellow-bg); color: var(--warning-yellow); }
.status-badge.completed { background: var(--info-blue-bg); color: var(--info-blue); }
.status-badge.failed { background: var(--critical-red-bg); color: var(--critical-red); }

.action-link {
  font-size: 12px;
  color: var(--text-tertiary);
  cursor: pointer;
  margin-left: 12px;
}

.action-link:hover { color: var(--text-primary); }
.action-link.danger:hover { color: var(--critical-red); }
.action-link.start { color: var(--healthy-green); }
.action-link.start:hover { color: var(--healthy-green); filter: brightness(1.2); }

/* Detail Modal */
.detail-overlay {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.detail-card {
  width: 640px;
  max-height: 85vh;
  background: var(--bg-card);
  border: 1px solid var(--border-default);
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.detail-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border-default);
  background: rgba(38,38,42,0.5);
}

.detail-title {
  display: flex;
  align-items: center;
  gap: 10px;
}

.detail-title h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.detail-close {
  font-size: 16px;
  color: var(--text-tertiary);
  cursor: pointer;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
}

.detail-close:hover {
  background: rgba(255,255,255,0.06);
  color: var(--text-primary);
}

.detail-card-body {
  padding: 20px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.detail-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.section-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-tertiary);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  font-family: var(--font-mono);
}

.section-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.info-row {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  background: var(--bg-input);
  border-radius: 6px;
}

.info-label {
  font-size: 10px;
  color: var(--text-tertiary);
  font-family: var(--font-mono);
}

.info-value {
  font-size: 12px;
  color: var(--text-primary);
}

.info-value.mono {
  font-family: var(--font-mono);
}

.mode-tag {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 500;
  font-family: var(--font-mono);
  width: fit-content;
}

.mode-tag.full { background: var(--info-blue-bg); color: var(--info-blue); }
.mode-tag.incremental { background: var(--violet-500-bg); color: var(--violet-500); }
.mode-tag.full_incremental { background: var(--warning-yellow-bg); color: var(--warning-yellow); }

/* Database Mappings */
.db-mapping-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.db-mapping-item {
  padding: 10px;
  background: var(--bg-input);
  border-radius: 6px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.db-mapping-header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.db-arrow {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-primary);
}

.db-badge {
  font-size: 9px;
  padding: 1px 5px;
  background: var(--violet-bg);
  color: var(--violet-300);
  border-radius: 3px;
}

.table-mapping-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding-left: 12px;
}

.table-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: 4px;
  font-size: 11px;
  color: var(--text-secondary);
}

.table-tag .mono {
  font-family: var(--font-mono);
}

.field-count {
  font-size: 9px;
  color: var(--info-blue);
}
</style>
