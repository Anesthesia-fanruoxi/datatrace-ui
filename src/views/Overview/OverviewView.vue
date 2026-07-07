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
            <span>3 个任务运行中</span>
          </div>
          <div class="mini-stat">
            <span class="stat-dot info"></span>
            <span>2 个数据源</span>
          </div>
          <div class="mini-stat">
            <span class="stat-dot warning"></span>
            <span>SSE 实时推送已连接</span>
          </div>
        </div>
      </div>
      <div class="hero-right">
        <div class="hero-action">
          <button class="btn-primary" @click="$router.push('/taskconfig')">+ 新建任务</button>
        </div>
      </div>
    </div>

    <!-- Row 1: Health + Activity Chart -->
    <div class="overview-row">
      <div class="health-card">
        <div class="card-header">
          <span class="card-title">数据源健康</span>
        </div>
        <div class="health-items">
          <div class="health-item">
            <span class="health-dot healthy"></span>
            <span class="health-name">生产MySQL 主库</span>
            <span class="health-latency mono">4ms</span>
            <span class="status-badge healthy">正常</span>
          </div>
          <div class="health-item">
            <span class="health-dot healthy"></span>
            <span class="health-name">测试MySQL 从库</span>
            <span class="health-latency mono">12ms</span>
            <span class="status-badge healthy">正常</span>
          </div>
        </div>
      </div>

      <div class="activity-card">
        <div class="card-header">
          <span class="card-title">同步速率</span>
        </div>
        <div class="chart-placeholder">
          <div class="chart-bar" v-for="i in 12" :key="i" :style="{ height: (Math.random() * 60 + 20) + '%' }"></div>
        </div>
      </div>
    </div>

    <!-- Row 2: Recent Activity + Quick Actions -->
    <div class="overview-row">
      <div class="recent-card">
        <div class="card-header">
          <span class="card-title">最近活动</span>
        </div>
        <div class="activity-list">
          <div class="activity-item">
            <span class="activity-dot info"></span>
            <div class="activity-content">
              <span class="activity-msg">任务「用户数据同步」已开始增量同步</span>
              <span class="activity-time">2 分钟前</span>
            </div>
          </div>
          <div class="activity-item">
            <span class="activity-dot healthy"></span>
            <div class="activity-content">
              <span class="activity-msg">数据源「生产MySQL」连接测试通过</span>
              <span class="activity-time">15 分钟前</span>
            </div>
          </div>
          <div class="activity-item">
            <span class="activity-dot warning"></span>
            <div class="activity-content">
              <span class="activity-msg">任务「归档同步」延迟超过阈值</span>
              <span class="activity-time">1 小时前</span>
            </div>
          </div>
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
// Overview page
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

.health-name {
  flex: 1;
  color: var(--text-primary);
}

.health-latency {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-tertiary);
}

/* Chart placeholder */
.chart-placeholder {
  padding: 16px;
  display: flex;
  align-items: flex-end;
  gap: 4px;
  height: 120px;
}

.chart-bar {
  flex: 1;
  background: var(--violet-bg);
  border-radius: 3px 3px 0 0;
  min-height: 10px;
  transition: height 0.3s ease;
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
  margin-top: 5px;
  flex-shrink: 0;
}

.activity-dot.info { background: var(--info-blue); }
.activity-dot.healthy { background: var(--healthy-green); }
.activity-dot.warning { background: var(--warning-yellow); }

.activity-content {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.activity-msg {
  font-size: 12px;
  color: var(--text-primary);
}

.activity-time {
  font-size: 10px;
  color: var(--text-tertiary);
  font-family: var(--font-mono);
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
