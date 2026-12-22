import { createRouter, createWebHistory } from 'vue-router'
import TaskMonitor from '@/views/TaskMonitor/TaskMonitorView.vue'
import Overview from '@/views/Overview/OverviewView.vue'
import DataSource from '@/views/DataSource/DataSourceView.vue'
import TaskConfig from '@/views/TaskConfig/TaskConfigView.vue'
import Credential from '@/views/Credential/CredentialView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/system/middleware', component: () => import('@/views/MiddlewareView.vue') },
    { path: '/', redirect: '/overview' },
    { path: '/overview', name: 'Overview', component: Overview },
    { path: '/datasources', name: 'DataSources', component: DataSource },
    { path: '/credentials', name: 'Credentials', component: Credential },
    { path: '/taskconfig', name: 'TaskConfig', component: TaskConfig },
    { path: '/taskmonitor', name: 'TaskMonitor', component: TaskMonitor },
  ]
})

export default router
