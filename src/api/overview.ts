import axios from 'axios'
import type { OverviewData } from '@/types'

const api = axios.create({
  baseURL: '/api/v1',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
})

export const overviewApi = {
  // 一次性获取概览页全部数据（统计、数据源健康、状态分布、任务完成情况）
  get: () => api.get<{ code: number; message: string; data: OverviewData }>('/overview')
}
