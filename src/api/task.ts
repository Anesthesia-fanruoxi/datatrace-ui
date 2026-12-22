import axios from 'axios'
import type { SyncTask, CreateTaskRequest, TaskProgress, TaskStats } from '@/types'

const api = axios.create({
  baseURL: '/api/v1',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
})

export interface LiveStatus {
  version?: string
  phase: 'backfill' | 'catchup' | 'normal' | 'failed'
  table: string
  error?: string
  rows: number
  total: number
  rate: number
  completed: number
  tables: number
  pending: number
  retention: number
  elapsed: number
}

export const taskApi = {
  live: () => api.get<{ code: number; data: Record<string, LiveStatus> }>('/tasks/live-status'),
  online: (id: string, data: CreateTaskRequest, preview = false) =>
    api.post<{ code: number; message?: string }>(`/tasks/${id}/online`, data, { params: { preview } }),

  list: () => api.get<{ code: number; data: SyncTask[] }>('/tasks'),

  get: (id: string) => api.get<{ code: number; data: SyncTask }>(`/tasks/${id}`),

  create: (data: CreateTaskRequest) =>
    api.post<{ code: number; data: SyncTask; message?: string }>('/tasks', data),

  update: (id: string, data: Partial<CreateTaskRequest>) =>
    api.put<{ code: number; data: SyncTask; message?: string }>(`/tasks/${id}`, data),

  delete: (id: string) => api.delete<{ code: number; message?: string }>(`/tasks/${id}`),

  getConfig: (id: string) =>
    api.get<{ code: number; data: any }>(`/tasks/${id}/config`),

  updateConfig: (id: string, config: any) =>
    api.put<{ code: number; data: any }>(`/tasks/${id}/config`, config),

  getStats: () => api.get<{ code: number; data: TaskStats }>('/tasks/stats'),

  start: (id: string) =>
    api.post<{ code: number; data: { message: string } }>(`/tasks/${id}/start`),

  stop: (id: string) =>
    api.post<{ code: number; data: { message: string } }>(`/tasks/${id}/stop`),

  pause: (id: string) =>
    api.post<{ code: number; data: { message: string } }>(`/tasks/${id}/pause`),

  resume: (id: string) =>
    api.post<{ code: number; data: { message: string } }>(`/tasks/${id}/resume`),

  getProgress: (id: string) =>
    api.get<{ code: number; data: TaskProgress }>(`/tasks/${id}/progress`),

  getLogs: (id: string) =>
    api.get<{ code: number; data: Array<{ time: string; level: string; category: string; message: string }> }>(`/tasks/${id}/logs`),

  clearLogs: (id: string) =>
    api.delete<{ code: number }>(`/tasks/${id}/logs`),

  getTableStatus: (id: string) =>
    api.get<{ code: number; data: Record<string, string> }>(`/tasks/${id}/table-status`),

  getStepStatus: (id: string) =>
    api.get<{ code: number; data: Record<string, string> }>(`/tasks/${id}/step-status`)
}
