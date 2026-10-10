<template>
  <div class="overview-page">
    <!-- Hero Card -->
    <div class="hero-card">
      <div class="hero-left">
        <h2 class="hero-title">DataTrace</h2>
        <p class="hero-sub">MySQL 数据同步监控系统</p>
        <div class="hero-stats">
          <div class="mini-stat">
            <span class="stat-dot healthy"></span>
            <span>{{ stats.running_tasks }} 个任务运行中</span>
          </div>
          <div class="mini-stat">
            <span class="stat-dot info"></span>
            <span>{{ stats.total_tasks }} 个任务</span>
          </div>
          <div class="mini-stat">
            <span class="stat-dot info"></span>
            <span>{{ stats.total_datasources }} 个数据源</span>
          </div>
        </div>
      </div>
      <div class="hero-right">
        <button class="btn-ghost" @click="loadOverview" :disabled="loading">
          <span class="refresh-icon" :class="{ spinning: loading }">⟳</span>
          <span>刷新</span>
        </button>
        <button class="btn-primary" @click="$router.push('/taskconfig')">+ 新建任务</button>
      </div>
    </div>

    <!-- Row 1: Health + Task Status -->
    <div class="overview-row">
      <div class="health-card">
        <div class="card-header">
          <span class="card-title">数据源健康</span>
        </div>
        <div class="health-items">
          <template v-if="healthItems.length">
            <div class="health-item" v-for="item in healthItems" :key="item.id">
              <span class="health-dot" :class="item.dotClass"></span>
              <span class="health-name">{{ item.name }}</span>
              <span class="health-latency mono">{{ item.latency }}</span>
              <span class="status-badge" :class="item.badgeClass">{{ item.label }}</span>
            </div>
          </template>
          <div class="empty-hint" v-else>暂无数据源</div>
        </div>
      </div>

      <div class="activity-card">
        <div class="card-header">
          <span class="card-title">任务状态分布</span>
        </div>
        <div class="status-dist">
          <template v-if="statusList.length">
            <div class="dist-row" v-for="s in statusList" :key="s.key">
              <span class="dist-label">{{ s.label }}</span>
              <div class="dist-track">
                <div class="dist-fill" :class="s.key" :style="{ width: distPct(s.count) + '%' }"></div>
              </div>
              <span class="dist-count mono">{{ s.count }}</span>
            </div>
          </template>
          <div class="empty-hint" v-else>暂无任务</div>
        </div>
      </div>
    </div>

    <!-- Row 2: Task Completion + Quick Actions -->
    <div class="overview-row">
      <div class="recent-card">
        <div class="card-header">
          <span class="card-title">任务完成情况</span>
        </div>
        <div class="activity-list">
          <template v-if="recentTasks.length">
            <div class="task-row" v-for="t in recentTasks" :key="t.id">
              <span class="activity-dot" :class="statusDot(t.status)"></span>
              <span class="task-row-name">{{ t.name }}</span>
              <span class="type-badge mono">{{ modeLabel(t.sync_mode) }}</span>
              <span class="status-badge" :class="statusBadge(t.status)">{{ statusLabel(t.status) }}</span>
              <span class="task-row-time mono">{{ timeAgo(t.updated_at) }}</span>
            </div>
          </template>
          <div class="empty-hint" v-else>暂无任务</div>
        </div>
      </div>

      <div class="quick-actions-card">
        <div class="card-header">
          <span class="card-title">快捷操作</span>
        </div>
        <div class="actions-list">
          <button class="action-btn" @click="$router.push('/taskconfig')">
            <span class="action-icon">⚙</span>
            <span>新建同步任务</span>
          </button>
          <button class="action-btn" @click="$router.push('/datasources')">
            <span class="action-icon">☁</span>
            <span>添加数据源</span>
          </button>
          <button class="action-btn" @click="$router.push('/credentials')">
            <span class="action-icon">⚿</span>
            <span>管理凭据</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { overviewApi } from '@/api/overview'
import type { OverviewData } from '@/types'

// 概览数据全部由后端一次请求返回（统计/健康/分布/任务完成），前端只负责展示
const overview = ref<OverviewData | null>(null)
const loading = ref(false)

async function loadOverview() {
  loading.value = true
  try {
    const res = await overviewApi.get()
    if (res.data.code === 200) {
      overview.value = res.data.data
    }
  } catch (err) {
    console.error('加载概览数据失败', err)
  } finally {
    loading.value = false
  }
}

// ─── 顶部统计 ───
const stats = computed(() => overview.value?.stats ?? { running_tasks: 0, total_tasks: 0, total_datasources: 0 })

// ─── 数据源健康 ───
const healthItems = computed(() =>
  (overview.value?.datasources ?? []).map(ds => ({
    id: ds.id,
    name: ds.name,
    latency: ds.latency_ms != null ? `${ds.latency_ms}ms` : '--',
    dotClass: ds.status === 'healthy' ? 'healthy' : ds.status === 'unhealthy' ? 'error' : 'unknown',
    badgeClass: ds.status === 'healthy' ? 'healthy' : ds.status === 'unhealthy' ? 'error' : 'unknown',
    label: ds.status === 'healthy' ? '正常' : ds.status === 'unhealthy' ? '异常' : '未检测'
  }))
)

// ─── 任务状态分布 ───
const STATUS_LABEL: Record<string, string> = {
  running: '运行中',
  idle: '空闲',
  completed: '已完成',
  failed: '失败',
  paused: '已暂停',
  stopped: '已停止'
}

const statusList = computed(() =>
  (overview.value?.status_dist ?? []).map(s => ({
    key: s.status,
    label: STATUS_LABEL[s.status] || s.status,
    count: s.count
  }))
)

function distPct(count: number): number {
  const total = stats.value.total_tasks
  if (!total) return 0
  return Math.max(4, Math.round((count / total) * 100))
}

// ─── 任务完成情况 ───
const SYNC_MODE_LABEL: Record<string, string> = {
  full: '全量',
  incremental: '增量',
  full_incremental: '全量+增量'
}

const recentTasks = computed(() => overview.value?.recent_tasks ?? [])

function modeLabel(mode: string): string {
  return SYNC_MODE_LABEL[mode] || mode
}
function statusLabel(status: string): string {
  return STATUS_LABEL[status] || status
}
function statusDot(status: string): string {
  if (status === 'completed') return 'healthy'
  if (status === 'failed') return 'warning'
  return 'info'
}
function statusBadge(status: string): string {
  if (status === 'completed') return 'healthy'
  if (status === 'failed') return 'error'
  if (status === 'running') return 'info'
  return 'unknown'
}

function timeAgo(timeStr: string): string {
  const t = new Date(timeStr.replace(' ', 'T'))
  if (isNaN(t.getTime())) return timeStr
  const diff = Date.now() - t.getTime()
  const min = Math.floor(diff / 60000)
  if (min < 1) return '刚刚'
  if (min < 60) return `${min} 分钟前`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr} 小时前`
  return `${Math.floor(hr / 24)} 天前`
}

onMounted(loadOverview)
</script>

<style scoped>
.overview-page {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-height: calc(100vh - var(--top-bar-height));
}

/* Hero Card */
.hero-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--bg-card);
  border: 1px solid var(--border-default);
  border-radius: 8px;
  padding: 24px 32px;
}

.hero-left {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.hero-title {
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0;
}

.hero-sub {
  font-size: 12px;
  color: var(--text-tertiary);
  margin: 0;
}

.hero-stats {
  display: flex;
  gap: 16px;
  margin-top: 10px;
}

.mini-stat {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--text-secondary);
  font-family: var(--font-mono);
}

.stat-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.stat-dot.healthy { background: var(--healthy-green); }
.stat-dot.info { background: var(--info-blue); }
.stat-dot.warning { background: var(--warning-yellow); }

.hero-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.btn-ghost {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: transparent;
  color: var(--text-secondary);
  border: 1px solid var(--border-default);
  padding: 8px 14px;
  border-radius: 6px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-ghost:hover:not(:disabled) {
  border-color: var(--violet-500);
  color: var(--text-primary);
}
.btn-ghost:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.refresh-icon {
  display: inline-block;
  font-size: 14px;
  line-height: 1;
}
.refresh-icon.spinning {
  animation: spin 0.8s linear infinite;
}
@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.btn-primary {
  background: var(--violet-500);
  color: #fff;
  border: none;
  padding: 8px 18px;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-primary:hover { background: #6D28C; }

/* Rows */
.overview-row {
  display: flex;
  gap: 16px;
}

.overview-row > * {
  flex: 1;
}

/* Cards */
.health-card,
.activity-card,
.recent-card,
.quick-actions-card {
  background: var(--bg-card);
  border: 1px solid var(--border-default);
  border-radius: 8px;
  overflow: hidden;
}

.card-header {
  padding: 14px 16px;
  border-bottom: 1px solid var(--border-default);
}

.card-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

/* Health */
.health-items {
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.health-item {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
}

.health-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.health-dot.healthy { background: var(--healthy-green); }
.health-dot.error { background: var(--critical-red); }
.health-dot.unknown { background: var(--text-tertiary); }

.health-name {
  flex: 1;
  color: var(--text-primary);
}

.health-latency {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-tertiary);
}

.status-badge {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 500;
}
.status-badge.healthy { background: var(--healthy-green-bg); color: var(--healthy-green); }
.status-badge.error { background: var(--critical-red-bg); color: var(--critical-red); }
.status-badge.info { background: var(--info-blue-bg); color: var(--info-blue); }
.status-badge.unknown { background: rgba(255, 255, 255, 0.06); color: var(--text-tertiary); }

/* Task status distribution */
.status-dist {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 120px;
  justify-content: center;
}

.dist-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
}

.dist-label {
  width: 56px;
  flex-shrink: 0;
  color: var(--text-secondary);
}

.dist-track {
  flex: 1;
  height: 8px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 4px;
  overflow: hidden;
}

.dist-fill {
  height: 100%;
  border-radius: 4px;
  transition: width 0.3s ease;
}
.dist-fill.running { background: var(--healthy-green); }
.dist-fill.idle { background: var(--info-blue); }
.dist-fill.completed { background: var(--violet-500); }
.dist-fill.failed { background: var(--critical-red); }
.dist-fill.paused { background: var(--warning-yellow); }
.dist-fill.stopped { background: var(--text-tertiary); }

.dist-count {
  width: 24px;
  flex-shrink: 0;
  text-align: right;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-tertiary);
}

/* Empty state */
.empty-hint {
  padding: 24px 16px;
  text-align: center;
  font-size: 12px;
  color: var(--text-tertiary);
}

/* Activity List */
.activity-list {
  padding: 8px 12px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.activity-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 8px;
  border-radius: 6px;
}

.activity-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}

.activity-dot.info { background: var(--info-blue); }
.activity-dot.healthy { background: var(--healthy-green); }
.activity-dot.warning { background: var(--warning-yellow); }

/* Task completion row */
.task-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px;
  border-radius: 6px;
  font-size: 12px;
}

.task-row-name {
  flex: 1;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-row-time {
  flex-shrink: 0;
  font-size: 10px;
  color: var(--text-tertiary);
  font-family: var(--font-mono);
}

.type-badge {
  flex-shrink: 0;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 10px;
  background: var(--violet-bg);
  color: var(--violet-500);
}

/* Quick Actions */
.actions-list {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.action-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  color: var(--text-secondary);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s ease;
  text-align: left;
}

.action-btn:hover {
  background: var(--violet-bg);
  border-color: var(--violet-500);
  color: var(--text-primary);
}

.action-icon {
  font-size: 16px;
}
</style>
