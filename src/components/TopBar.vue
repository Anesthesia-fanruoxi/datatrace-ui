<template>
  <div class="topbar">
    <div class="topbar-left">
      <span class="page-title">{{ pageTitle }}</span>
    </div>
    <div class="topbar-right">
      <div class="search-box">
        <el-icon :size="14"><Search /></el-icon>
        <span class="search-placeholder">搜索...</span>
      </div>
      <div class="user-avatar">
        <span>U</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Search } from '@element-plus/icons-vue'

const route = useRoute()

const titleMap: Record<string, string> = {
  '/overview': '概览',
  '/datasources': '数据源配置',
  '/credentials': '凭据管理',
  '/taskconfig': '任务配置',
  '/taskmonitor': '任务监控',
  '/system/middleware': '系统 / 中间件监控',
}

const pageTitle = computed(() => {
  const path = route.path
  for (const [key, val] of Object.entries(titleMap)) {
    if (path.startsWith(key)) return val
  }
  return 'DataTrace'
})
</script>

<style scoped>
.topbar {
  height: var(--top-bar-height);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  background: var(--bg-secondary);
  border-bottom: 1px solid var(--border-default);
  flex-shrink: 0;
}

.topbar-left {
  display: flex;
  align-items: center;
}

.page-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
  font-family: var(--font-sans);
}

.topbar-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 200px;
  height: 28px;
  padding: 0 10px;
  background: var(--bg-input);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  cursor: pointer;
}

.search-placeholder {
  font-size: 12px;
  color: var(--text-disabled);
  font-family: var(--font-sans);
}

.user-avatar {
  width: 28px;
  height: 28px;
  border-radius: 14px;
  background: var(--violet-500);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
</style>
