import { defineStore } from 'pinia'
import { ref } from 'vue'
import { credentialApi } from '@/api/credential'
import type { Credential, CreateCredentialRequest } from '@/types'

export const useCredentialStore = defineStore('credential', () => {
  const credentials = ref<Credential[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  async function fetchList() {
    loading.value = true
    error.value = null
    try {
      const res = await credentialApi.list()
      if (res.data.code === 200) {
        credentials.value = res.data.data
      }
    } catch (err: any) {
      error.value = err.message || '获取凭据列表失败'
    } finally {
      loading.value = false
    }
  }

  async function create(data: CreateCredentialRequest) {
    loading.value = true
    error.value = null
    try {
      const res = await credentialApi.create(data)
      if (res.data.code === 200) {
        credentials.value.push(res.data.data)
        return res.data.data
      }
    } catch (err: any) {
      error.value = err.message || '创建凭据失败'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function update(id: string, data: Partial<CreateCredentialRequest>) {
    loading.value = true
    error.value = null
    try {
      const res = await credentialApi.update(id, data)
      if (res.data.code === 200) {
        const index = credentials.value.findIndex(c => c.id === id)
        if (index !== -1) {
          credentials.value[index] = res.data.data
        }
        return res.data.data
      }
    } catch (err: any) {
      error.value = err.message || '更新凭据失败'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function remove(id: string) {
    loading.value = true
    error.value = null
    try {
      await credentialApi.delete(id)
      credentials.value = credentials.value.filter(c => c.id !== id)
    } catch (err: any) {
      error.value = err.message || '删除凭据失败'
      throw err
    } finally {
      loading.value = false
    }
  }

  return {
    credentials,
    loading,
    error,
    fetchList,
    create,
    update,
    remove
  }
})
