import axios from 'axios'
import type { DataSource, CreateDataSourceRequest, TestConnectionRequest } from '@/types'

const api = axios.create({
  baseURL: '/api/v1',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
})

export const datasourceApi = {
  list: () => api.get<{ code: number; message: string; data: DataSource[] }>('/datasources'),

  get: (id: string) => api.get<{ code: number; message: string; data: DataSource }>(`/datasources/${id}`),

  create: (data: CreateDataSourceRequest) =>
    api.post<{ code: number; message: string; data: DataSource }>('/datasources', data),

  update: (id: string, data: Partial<CreateDataSourceRequest>) =>
    api.put<{ code: number; message: string; data: DataSource }>(`/datasources/${id}`, data),

  delete: (id: string) => api.delete<{ code: number; message: string }>(`/datasources/${id}`),

  testConnection: (data: TestConnectionRequest) =>
    api.post<{ code: number; message: string; data: { message: string } }>('/datasources/test', data),

  testConnectionById: (id: string) =>
    api.post<{ code: number; message: string; data: { message: string } }>(`/datasources/${id}/test`),

  getHealth: () => api.get<{ code: number; message: string; data: Record<string, { datasource_id: string; status: string; latency_ms: number; last_checked_at: string | null; error_message?: string }> }>('/datasources/health'),

  checkHealth: (id: string) =>
    api.post<{ code: number; message: string; data: { healthy: boolean; message: string; latency?: number } }>(`/datasources/${id}/health`),

  // 获取数据源的数据库+表结构（树形）
  getDatabaseTables: (id: string) =>
    api.get<{ code: number; message: string; data: Array<{ database: string; tables: string[] }> }>(`/datasources/${id}/database-tables`),

  // 获取指定表的字段信息
  getTableColumns: (id: string, database: string, table: string) =>
    api.get<{ code: number; message: string; data: Array<{ name: string; type: string; is_primary: boolean }> }>(`/datasources/${id}/tables/${encodeURIComponent(database)}/${encodeURIComponent(table)}/columns`)
}
