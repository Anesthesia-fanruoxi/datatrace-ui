import { defineStore } from 'pinia'
import { ref } from 'vue'
import { datasourceApi } from '@/api/datasource'
import type { DataSource, TestConnectionRequest } from '@/types'

export const useDatasourceStore = defineStore('datasource', () => {
  const datasources = ref<DataSource[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const healthStatus = ref<Record<string, any> | null>(null)

  // 合并健康状态到数据源列表
  function mergeHealthStatus() {
    const health = healthStatus.value
    if (!health) return
    datasources.value = datasources.value.map(ds => ({
      ...ds,
      healthy: health[ds.id]?.status === 'healthy'
    }))
  }

  async function fetchList() {
    loading.value = true
    error.value = null
    try {
      const res = await datasourceApi.list()
      if (res.data.code === 200) {
        datasources.value = res.data.data || []
      } else {
        error.value = res.data.message || '获取数据源列表失败'
      }
    } catch (err: any) {
      error.value = err.response?.data?.message || err.message || '获取数据源列表失败'
    } finally {
      loading.value = false
    }
  }

  async function create(data: Partial<DataSource> & { host: string; port: number; username: string; password: string }) {
    loading.value = true
    error.value = null
    try {
      const res = await datasourceApi.create(data as any)
      if (res.data.code === 200) {
        datasources.value.push(res.data.data)
        return res.data.data
      } else {
        throw new Error(res.data.message || '创建数据源失败')
      }
    } catch (err: any) {
      error.value = err.response?.data?.message || err.message || '创建数据源失败'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function update(id: string, data: Partial<DataSource>) {
    loading.value = true
    error.value = null
    try {
      const res = await datasourceApi.update(id, data)
      if (res.data.code === 200) {
        const index = datasources.value.findIndex(ds => ds.id === id)
        if (index !== -1) {
          datasources.value[index] = res.data.data
        }
        return res.data.data
      } else {
        throw new Error(res.data.message || '更新数据源失败')
      }
    } catch (err: any) {
      error.value = err.response?.data?.message || err.message || '更新数据源失败'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function remove(id: string) {
    loading.value = true
    error.value = null
    try {
      await datasourceApi.delete(id)
      datasources.value = datasources.value.filter(ds => ds.id !== id)
    } catch (err: any) {
      error.value = err.message || '删除数据源失败'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function testConnection(data: TestConnectionRequest) {
    loading.value = true
    error.value = null
    try {
      const res = await datasourceApi.testConnection(data)
      return res.data
    } catch (err: any) {
      error.value = err.message || '测试连接失败'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function fetchHealth() {
    try {
      const res = await datasourceApi.getHealth()
      if (res.data.code === 200) {
        healthStatus.value = res.data.data
        mergeHealthStatus()
      }
    } catch (err: any) {
      console.error('获取健康状态失败', err)
    }
  }

  return {
    datasources,
    loading,
    error,
    healthStatus,
    fetchList,
    create,
    update,
    remove,
    testConnection,
    fetchHealth
  }
})
