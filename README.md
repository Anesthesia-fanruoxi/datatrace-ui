# DataTrace - MySQL 数据同步系统

基于 Vue 3 + TypeScript + Vite + Element Plus 的 MySQL 同步监控系统前端。

## 技术栈

| 技术 | 用途 |
|---|---|
| Vue 3 | 前端框架 |
| TypeScript | 类型安全 |
| Vite | 构建工具 |
| Pinia | 状态管理 |
| Element Plus | UI 组件库（按需引入） |
| Vue Router | 路由管理 |
| EventSource | SSE 客户端 |

## 设计稿还原

严格还原 Ardot 设计稿 `DataTrace - MySQL 同步系统`（fileId: `699506534878405`）的视觉细节：

### 设计系统

| 令牌 | 值 |
|---|---|
| 背景主色 | `#0E0E10` |
| 背景次色 / 卡片 | `#18181D` |
| 边框默认 | `#26262A` |
| 文本主色 | `#FAFAFA` |
| 文本次色 | `#A1A1AA` |
| 激活紫 | `#7C3AED` / `#B388FF` |
| 信息蓝 | `#29B6F6` |
| 健康绿 | `#4CAF50` |
| 警告黄 | `#E6A817` |
| 危险红 | `#FF5252` |
| 字体 UI | Inter |
| 字体数据 | JetBrains Mono |

## 页面

| 页面 | 路由 | 说明 |
|---|---|---|
| 概览 | `/overview` | Hero 卡片 + 数据源健康 + 同步速率图 + 最近活动 + 快捷操作 |
| 数据源配置 | `/datasources` | 数据源表格 + 搜索 + 新建弹窗 |
| 凭据管理 | `/credentials` | 凭据卡片网格 + 搜索 + 新建弹窗 |
| 任务配置 | `/task-config` | 任务表格 + 4 步向导弹窗 |
| 任务监控 | `/task-monitor` | 任务列表 + 详情面板 + 指标卡片 + 步骤条 + 进度表 + 日志面板 |

## 项目结构

```
src/
├── main.ts                          # 应用入口
├── App.vue                          # 根组件（Sidebar + TopBar 导航布局）
├── router/index.ts                  # 路由配置
├── stores/                          # Pinia 状态管理
│   ├── credential.ts                # 凭据 Store
│   ├── datasource.ts                # 数据源 Store（含健康状态）
│   └── task.ts                      # 任务 Store（配置+监控+SSE 连接）
├── api/                             # HTTP 请求封装
│   ├── credential.ts                # 凭据 API
│   ├── datasource.ts                # 数据源 API
│   └── task.ts                      # 任务 API
├── types/index.ts                   # TypeScript 类型定义
├── utils/dialog.ts                  # 对话框工具
├── assets/styles/design-tokens.css  # 设计令牌（CSS 变量）
├── components/                      # 通用组件
│   ├── Sidebar.vue                  # 侧边栏导航（全局共用）
│   ├── TopBar.vue                   # 顶部栏（全局共用）
│   ├── TaskWizard/                  # 4 步任务向导弹窗
│   ├── DataSourceModal/             # 新建数据源弹窗
│   └── CredentialModal/             # 新建凭据弹窗
└── views/                           # 页面视图
    ├── Overview/OverviewView.vue
    ├── DataSource/DataSourceView.vue
    ├── Credential/CredentialView.vue
    ├── TaskConfig/TaskConfigView.vue
    └── TaskMonitor/TaskMonitorView.vue
```

## SSE 集成

前端通过 `useTaskStore` 管理 SSE 连接，实时接收后端推送的事件：

```typescript
// stores/task.ts
function connectSSE(taskId: string) {
    const topics = [
        `task:${taskId}:detail`,
        `task:${taskId}:progress`,
        `task:${taskId}:logs`,
        `task:${taskId}:table_status`,
        `task:${taskId}:step_status`,
    ].join(',')

    const es = new EventSource(`/api/v1/sse?topics=${topics}`)

    es.addEventListener('task_detail', (e) => { /* 更新任务状态 */ })
    es.addEventListener('progress', (e) => { /* 更新进度 */ })
    es.addEventListener('log', (e) => { /* 追加日志 */ })
    es.addEventListener('table_status', (e) => { /* 更新表状态 */ })
    es.addEventListener('step_status', (e) => { /* 更新步骤状态 */ })
}
```

**生命周期**：页面进入建立连接，页面离开断开连接。

## 交互规范

| 场景 | 表现 |
|---|---|
| 成功操作 | Toast 绿色提示，3s 自动关闭 |
| 错误操作 | Toast 红色提示，5s 可手动关闭 |
| 按钮操作 | loading 状态，禁用点击 |
| 删除确认 | MessageBox 弹窗确认 |
| 弹窗确认 | Enter 键触发 |
| 弹窗取消 | Esc 键关闭 |
| 双列表选择 | 左侧 checkbox 与右侧 tag 严格同步 |

## 开发

```bash
npm install
npm run dev     # http://localhost:3000
npm run build
```
# DataTrace - MySQL 数据同步系统

基于 Vue 3 + TypeScript + Vite + Element Plus 的 MySQL 同步监控系统前端。

## 设计稿还原

严格还原 Ardot 设计稿 `DataTrace - MySQL 同步系统`（fileId: `699506534878405`）的视觉细节：

### 设计系统

| 令牌 | 值 |
|---|---|
| 背景主色 | `#0E0E10` |
| 背景次色 / 卡片 | `#18181D` |
| 边框默认 | `#26262A` |
| 文本主色 | `#FAFAFA` |
| 文本次色 | `#A1A1AA` |
| 激活紫 | `#7C3AED` / `#B388FF` |
| 信息蓝 | `#29B6F6` |
| 健康绿 | `#4CAF50` |
| 警告黄 | `#E6A817` |
| 危险红 | `#FF5252` |
| 字体 UI | Inter |
| 字体数据 | JetBrains Mono |

### 页面

| 页面 | 路由 | 说明 |
|---|---|---|
| 概览 | `/overview` | Hero 卡片 + 数据源健康 + 同步速率图 + 最近活动 + 快捷操作 |
| 数据源配置 | `/datasources` | 数据源表格 + 搜索 + 新建弹窗 |
| 凭据管理 | `/credentials` | 凭据卡片网格 + 搜索 + 新建弹窗 |
| 任务配置 | `/taskconfig` | 任务表格 + 4 步向导弹窗 |
| 任务监控 | `/taskmonitor` | 任务列表 + 详情面板 + 指标卡片 + 步骤条 + 进度表 + 日志面板 |

## 开发

```bash
npm install
npm run dev     # http://localhost:3000
npm run build
```

## 项目结构

```
src/
├── components/
│   ├── Sidebar.vue          # 侧边栏导航（全局共用）
│   ├── TopBar.vue            # 顶部栏（全局共用）
│   ├── TaskWizard/          # 4 步任务向导弹窗
│   ├── DataSourceModal/     # 新建数据源弹窗
│   └── CredentialModal/    # 新建凭据弹窗
├── views/
│   ├── Overview/
│   ├── DataSource/
│   ├── Credential/
│   ├── TaskConfig/
│   └── TaskMonitor/
├── router/
├── assets/styles/design-tokens.css  # 设计令牌（CSS 变量）
└── main.ts
```
