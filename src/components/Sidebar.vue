<template>
  <div class="sidebar">
    <!-- Brand -->
    <div class="brand-area">
      <div class="brand-logo">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
          <ellipse cx="10" cy="3.5" rx="6.5" ry="2.5" stroke="#B388FF" stroke-width="1.2" fill="none"/>
          <path d="M3.5 6 Q10 4 16.5 6" stroke="#B388FF" stroke-width="1.2" fill="none"/>
          <path d="M3.5 10 Q10 8 16.5 10" stroke="#B388FF" stroke-width="1.2" fill="none"/>
        </svg>
      </div>
      <span class="brand-name">DataTrace</span>
    </div>

    <!-- Nav -->
    <div class="nav-container">
      <div
        v-for="item in navItems"
        :key="item.route"
        class="nav-item"
        :class="{ active: currentRoute === item.route }"
        @click="go(item.route)"
      >
        <component :is="item.icon" class="nav-icon" />
        <span>{{ item.label }}</span>
      </div>
      <div class="section-title">系统</div>
      <router-link to="/system/middleware" class="nav-item" active-class="active">
        <Monitor class="nav-icon" />中间件监控
      </router-link>
    </div>

    <!-- Spacer -->
    <div class="nav-spacer"></div>

    <!-- Theme Toggle -->
    <div class="sidebar-footer">
      <button class="theme-toggle" @click="toggleTheme">
        <span class="theme-icon">{{ isDark ? '☀️' : '🌙' }}</span>
        <span>{{ isDark ? '浅色模式' : '深色模式' }}</span>
      </button>
      <span class="sidebar-version">v1.0.0</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Grid,
  Monitor,
  Coin,
  Key,
  Setting,
  VideoPlay
} from '@element-plus/icons-vue'

const route = useRoute()
const router = useRouter()

const currentRoute = computed(() => route.path)

const isDark = ref(true)

onMounted(() => {
  const saved = localStorage.getItem('theme')
  isDark.value = saved !== 'light'
  applyTheme()
})

function toggleTheme() {
  isDark.value = !isDark.value
  localStorage.setItem('theme', isDark.value ? 'dark' : 'light')
  applyTheme()
}

function applyTheme() {
  document.documentElement.setAttribute('data-theme', isDark.value ? 'dark' : 'light')
}

const navItems = [
  { route: '/overview', label: '概览', icon: Grid },
  { route: '/datasources', label: '数据源配置', icon: Coin },
  { route: '/credentials', label: '凭据管理', icon: Key },
  { route: '/taskconfig', label: '任务配置', icon: Setting },
  { route: '/taskmonitor', label: '任务监控', icon: VideoPlay },
]

const go = (path: string) => {
  router.push(path)
}
</script>

<style scoped>
.section-title { margin: 22px 12px 7px; color: var(--text-tertiary); font-size: 12px }
.nav-item { text-decoration: none }
.sidebar {
  width: var(--sidebar-width);
  height: 100vh;
  background: var(--bg-secondary);
  border-right: 1px solid var(--border-default);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.brand-area {
  height: 56px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 20px;
  flex-shrink: 0;
}

.brand-logo {
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.brand-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  font-family: var(--font-sans);
}

.nav-container {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 12px;
  overflow-y: auto;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 12px;
  height: 36px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
  color: var(--text-tertiary);
  font-size: 14px;
  font-family: var(--font-sans);
}

.nav-item:hover {
  background: var(--bg-hover);
  color: var(--text-secondary);
}

.nav-item.active {
  background: var(--violet-bg);
  color: var(--violet-300);
}

.nav-icon {
  width: 16px;
  height: 16px;
}

.nav-spacer {
  flex: 1;
}

.sidebar-footer {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  border-top: 1px solid var(--border-default);
  flex-shrink: 0;
}

.theme-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 6px;
  border: 1px solid var(--border-default);
  background: var(--bg-primary);
  color: var(--text-secondary);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s;
}
.theme-toggle:hover {
  background: var(--bg-card);
  color: var(--text-primary);
  border-color: var(--border-active);
}
.theme-icon { font-size: 14px; }

.sidebar-version {
  font-size: 12px;
  font-family: var(--font-mono);
  font-weight: 500;
  color: var(--text-disabled);
  padding-left: 4px;
}
</style>
