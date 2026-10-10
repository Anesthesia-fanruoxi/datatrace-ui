<template>
  <div class="credential-page">
    <!-- Header -->
    <div class="page-header">
      <div class="header-left">
        <h2 class="page-title">凭据管理</h2>
        <p class="page-sub">管理数据库账号与访问密钥</p>
      </div>
      <div class="header-right">
        <div class="search-box">
          <span class="search-icon">⌕</span>
          <input
            v-model="searchQuery"
            class="search-input"
            placeholder="搜索凭据名称..."
          />
        </div>
        <button class="btn-primary" @click="showModal = true">+ 新建凭据</button>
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

    <!-- Credential Cards -->
    <div class="credential-grid" v-if="!store.loading">
      <div
        class="credential-card"
        v-for="cred in filteredCredentials"
        :key="cred.id"
      >
        <div class="card-icon">
          <span class="icon-text">DB</span>
        </div>

        <div class="card-body">
          <div class="card-top">
            <div class="card-name-box">
              <span class="card-name">{{ cred.name }}</span>
              <span class="type-badge">{{ cred.type }}</span>
            </div>
            <div class="card-ops">
              <span class="action-link" @click="editCredential(cred)">编辑</span>
              <span class="action-link danger" @click="deleteCredential(cred)">删除</span>
            </div>
          </div>

          <div class="card-meta">
            <span class="meta-item mono">{{ cred.username }}</span>
            <span class="meta-separator">·</span>
            <span class="meta-item">权限: {{ cred.permissions }}</span>
            <span class="meta-separator">·</span>
            <span class="use-badge" :class="{ used: cred.used }">
              <span class="use-dot"></span>
              {{ cred.used ? '使用中' : '未使用' }}
            </span>
          </div>
        </div>
      </div>

      <!-- Empty State -->
      <div v-if="filteredCredentials.length === 0 && !store.loading" class="empty-state">
        <span class="empty-icon">🔐</span>
        <span class="empty-text">暂无凭据</span>
        <button class="btn-primary" @click="showModal = true">新建凭据</button>
      </div>
    </div>

    <!-- Modal -->
    <CredentialModal
      v-if="showModal"
      :editData="editingCredential"
      @close="closeModal"
      @saved="onCredentialSaved"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useCredentialStore } from '@/stores/credential'
import CredentialModal from '@/components/CredentialModal/CredentialModal.vue'
import type { Credential } from '@/types'
import { confirmDialog, toastMessage } from '@/utils/dialog'

const store = useCredentialStore()
const showModal = ref(false)
const editingCredential = ref<Credential | null>(null)
const searchQuery = ref('')

const filteredCredentials = computed(() => {
  if (!searchQuery.value) return store.credentials
  const query = searchQuery.value.toLowerCase()
  return store.credentials.filter(c =>
    c.name.toLowerCase().includes(query) ||
    c.username.toLowerCase().includes(query)
  )
})

onMounted(async () => {
  await store.fetchList()
})

function editCredential(cred: Credential) {
  editingCredential.value = cred
  showModal.value = true
}

async function deleteCredential(cred: Credential) {
  const ok = await confirmDialog(`确定要删除凭据「${cred.name}」吗？`, '确认删除', { type: 'warning', confirmText: '删除' })
  if (!ok) return
  try {
    await store.remove(cred.id)
    toastMessage('凭据已删除', 'success')
  } catch (err) {
    toastMessage('删除失败', 'error')
  }
}

function closeModal() {
  showModal.value = false
  editingCredential.value = null
}

async function onCredentialSaved() {
  showModal.value = false
  editingCredential.value = null
  await store.fetchList()
}
</script>

<style scoped>
.credential-page {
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

.header-right {
  display: flex;
  gap: 8px;
  align-items: center;
}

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

/* Search */
.search-box {
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--bg-card);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 0 10px;
  height: 32px;
  width: 200px;
}

.search-icon { color: var(--text-tertiary); font-size: 14px; }
.search-input {
  background: none;
  border: none;
  outline: none;
  color: var(--text-primary);
  font-size: 12px;
  width: 100%;
}

.search-input::placeholder { color: var(--text-disabled); }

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

/* Grid */
.credential-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.credential-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 18px 20px;
  background: var(--bg-card);
  border: 1px solid var(--border-default);
  border-radius: 8px;
  transition: all 0.2s;
}

.credential-card:hover {
  border-color: var(--border-hover);
  background: var(--bg-card-hover);
}

.card-icon {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  background: var(--violet-500-bg);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.icon-text {
  font-size: 13px;
  font-weight: 700;
  color: var(--violet-500);
  font-family: var(--font-mono);
}

.card-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-name-box {
  display: flex;
  align-items: center;
  gap: 8px;
}

.card-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.type-badge {
  background: var(--info-blue-bg);
  color: var(--info-blue);
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 10px;
  font-family: var(--font-mono);
  font-weight: 500;
}

.card-ops {
  display: flex;
  gap: 10px;
}

.action-link {
  font-size: 12px;
  color: var(--text-tertiary);
  cursor: pointer;
}

.action-link:hover { color: var(--text-primary); }
.action-link.danger:hover { color: var(--critical-red); }

.card-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}

.meta-item {
  font-size: 12px;
  color: var(--text-tertiary);
  font-family: var(--font-mono);
}

.meta-separator {
  color: var(--text-disabled);
  font-size: 10px;
}

.use-badge {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 9px;
  background: var(--border-default);
  font-size: 10px;
  font-weight: 500;
  color: var(--text-tertiary);
}

.use-badge.used {
  background: var(--healthy-green-bg);
  color: var(--healthy-green);
}

.use-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--text-tertiary);
}

.use-badge.used .use-dot {
  background: var(--healthy-green);
}

/* Empty State */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 60px 20px;
  background: var(--bg-card);
  border: 1px solid var(--border-default);
  border-radius: 8px;
  color: var(--text-tertiary);
}

.empty-icon { font-size: 32px; }
.empty-text { font-size: 14px; }
</style>
