import axios from 'axios'
import type { Credential, CreateCredentialRequest } from '@/types'

const api = axios.create({
  baseURL: '/api/v1',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
})

export const credentialApi = {
  list: () => api.get<{ code: number; data: Credential[] }>('/credentials'),

  get: (id: string) => api.get<{ code: number; data: Credential }>(`/credentials/${id}`),

  create: (data: CreateCredentialRequest) =>
    api.post<{ code: number; data: Credential }>('/credentials', data),

  update: (id: string, data: Partial<CreateCredentialRequest>) =>
    api.put<{ code: number; data: Credential }>(`/credentials/${id}`, data),

  delete: (id: string) => api.delete<{ code: number }>(`/credentials/${id}`),

  testConnection: (id: string) =>
    api.post<{ code: number; data: { success: boolean; message: string } }>(`/credentials/${id}/test`)
}
