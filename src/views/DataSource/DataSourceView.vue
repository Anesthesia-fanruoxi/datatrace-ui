<template>
  <div class="datasource-page">
    <!-- Header -->
    <div class="page-header">
      <div class="header-left">
        <h2 class="page-title">数据源配置</h2>
        <p class="page-sub">管理 MySQL 连接信息</p>
      </div>
      <div class="header-right">
        <button class="btn-primary" @click="showModal = true">+ 新建数据源</button>
      </div>
    </div>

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

    <!-- Toolbar -->
    <div class="toolbar">
      <div class="search-box">
        <span class="search-icon">⌕</span>
        <input
          v-model="searchQuery"
          class="search-input"
          placeholder="搜索数据源名称或地址..."
          @input="filterDataSources"
        />
      </div>
    </div>

    <!-- Table -->
    <div class="data-table">
      <div class="table-header">
        <span class="col-name">名称</span>
        <span class="col-host">地址</span>
        <span class="col-type">类型</span>
        <span class="col-status">状态</span>
        <span class="col-actions">操作</span>
      </div>

      <div v-if="filteredSources.length === 0 && !store.loading" class="table-empty">
        暂无数据源，点击"新建数据源"添加
      </div>

      <div
        class="table-row"
        v-for="ds in filteredSources"
        :key="ds.id"
      >
        <span class="col-name">
          <span class="row-dot" :class="{ healthy: ds.healthy, error: !ds.healthy }"></span>
          {{ ds.name }}
        </span>
        <span class="col-host mono">{{ ds.host }}:{{ ds.port }}</span>
        <span class="col-type">
          <span class="type-badge">{{ ds.type }}</span>
        </span>
        <span class="col-status">
          <span class="status-badge" :class="{ healthy: ds.healthy, error: !ds.healthy }">
            {{ ds.healthy ? '正常' : '异常' }}
          </span>
        </span>
        <span class="col-actions">
          <span class="action-link" @click="editDataSource(ds)">编辑</span>
          <span class="action-link danger" @click="deleteDataSource(ds)">删除</span>
        </span>
      </div>
    </div>

    <!-- Status Bar -->
    <div class="status-bar">
      <span class="status-left">
        共 {{ filteredSources.length }} 个数据源
        · {{ healthyCount }} 正常
        · {{ errorCount }} 异常
      </span>
      <span class="status-right">
        <span class="sse-dot"></span>
        SSE 已连接 · 实时推送
      </span>
    </div>

    <!-- Modal -->
    <DataSourceModal
      v-if="showModal"
      :editData="editingDataSource"
      @close="closeModal"
      @saved="onDataSourceSaved"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useDatasourceStore } from '@/stores/datasource'
import DataSourceModal from '@/components/DataSourceModal/DataSourceModal.vue'
import type { DataSource } from '@/types'
import { confirmDialog, toastMessage } from '@/utils/dialog'

const store = useDatasourceStore()
const showModal = ref(false)
const editingDataSource = ref<DataSource | null>(null)
const searchQuery = ref('')

const filteredSources = computed(() => {
  if (!searchQuery.value) return store.datasources
  const query = searchQuery.value.toLowerCase()
  return store.datasources.filter(ds =>
    ds.name.toLowerCase().includes(query) ||
    ds.host.toLowerCase().includes(query)
  )
})

const healthyCount = computed(() =>
  filteredSources.value.filter(ds => ds.healthy !== false).length
)
const errorCount = computed(() =>
  filteredSources.value.filter(ds => ds.healthy === false).length
)

onMounted(async () => {
  await store.fetchList()
  await store.fetchHealth()
})

function editDataSource(ds: DataSource) {
  editingDataSource.value = ds
  showModal.value = true
}

async function deleteDataSource(ds: DataSource) {
  const ok = await confirmDialog(`确定要删除数据源「${ds.name}」吗？`, '确认删除', { type: 'warning', confirmText: '删除' })
  if (!ok) return
  try {
    await store.remove(ds.id)
    toastMessage('数据源已删除', 'success')
  } catch (err) {
    toastMessage('删除失败', 'error')
  }
}

function closeModal() {
  showModal.value = false
  editingDataSource.value = null
}

async function onDataSourceSaved() {
  showModal.value = false
  editingDataSource.value = null
  await store.fetchList()
  await store.fetchHealth()
}

function filterDataSources() {
  // Reactive via computed
}
</script>

<style scoped>
.datasource-page {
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

.error-state {
  color: var(--critical-red);
}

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

/* Toolbar */
.toolbar {
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--bg-card);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 0 10px;
  height: 32px;
  width: 260px;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
}

.search-icon { color: var(--text-tertiary); font-size: 14px; }
.search-input {
  background: none;
  border: none;
  outline: none;
  color: var(--text-primary);
  font-size: 12px;
  width: 100%;
  font-family: var(--font-mono);
}

.search-input::placeholder { color: var(--text-disabled); }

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

.col-name { width: 250px; display: flex; align-items: center; gap: 8px; color: var(--text-primary); }
.col-host { width: 200px; font-family: var(--font-mono); color: var(--text-secondary); }
.col-type { width: 100px; }
.col-status { width: 100px; }
.col-actions { flex: 1; text-align: right; }

.row-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}

.row-dot.healthy { background: var(--healthy-green); }
.row-dot.error { background: var(--critical-red); }

.type-badge {
  background: var(--info-blue-bg);
  color: var(--info-blue);
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 10px;
  font-family: var(--font-mono);
  font-weight: 500;
}

.status-badge {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 500;
}

.status-badge.healthy { background: var(--healthy-green-bg); color: var(--healthy-green); }
.status-badge.error { background: var(--critical-red-bg); color: var(--critical-red); }

.action-link {
  font-size: 12px;
  color: var(--text-tertiary);
  cursor: pointer;
  margin-left: 12px;
}

.action-link:hover { color: var(--text-primary); }
.action-link.danger:hover { color: var(--critical-red); }

/* Status Bar */
.status-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: var(--bg-card);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 6px 12px;
  font-size: 11px;
}

.status-left { color: var(--text-tertiary); font-family: var(--font-mono); }
.status-right { color: var(--healthy-green); font-family: var(--font-mono); font-weight: 500; }

.sse-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--healthy-green);
  margin-right: 6px;
  box-shadow: 0 0 4px rgba(76, 175, 80, 0.4);
}
</style>
