import { defineStore } from 'pinia'
import { ref } from 'vue'
import { taskApi } from '@/api/task'
import type { SyncTask, CreateTaskRequest, TaskProgress, TaskStats } from '@/types'

export const useTaskStore = defineStore('task', () => {
  const tasks = ref<SyncTask[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const stats = ref<TaskStats | null>(null)
  const currentProgress = ref<TaskProgress | null>(null)

  async function fetchList() {
    loading.value = true
    error.value = null
    try {
      const res = await taskApi.list()
      if (res.data.code === 200) {
        tasks.value = res.data.data.map((task: any) => normalizeTask(task))
      }
    } catch (err: any) {
      error.value = err.message || '获取任务列表失败'
    } finally {
      loading.value = false
    }
  }

  /** 统一处理后端返回的任务对象 */
  function normalizeTask(task: any): SyncTask {
    // config 可能是字符串，尝试解析
    if (typeof task.config === 'string' && task.config) {
      try {
        task.config = JSON.parse(task.config)
      } catch {
        // 解析失败保持原样
      }
    }
    return task as SyncTask
  }

  async function create(data: CreateTaskRequest) {
    loading.value = true
    error.value = null
    try {
      const res = await taskApi.create(data)
      if (res.data.code === 200) {
        const task = normalizeTask(res.data.data)
        tasks.value.push(task)
        return task
      }
    } catch (err: any) {
      error.value = err.message || '创建任务失败'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function update(id: string, data: Partial<CreateTaskRequest>) {
    loading.value = true
    error.value = null
    try {
      const res = await taskApi.update(id, data)
      if (res.data.code === 200) {
        const task = normalizeTask(res.data.data)
        const index = tasks.value.findIndex(t => t.id === id)
        if (index !== -1) {
          tasks.value[index] = task
        }
        return task
      }
    } catch (err: any) {
      error.value = err.message || '更新任务失败'
      throw err
    } finally {
      loading.value = false
    }
  }

  /** 获取单个任务详情（从后端） */
  async function fetchOne(id: string): Promise<SyncTask | null> {
    try {
      const res = await taskApi.get(id)
      if (res.data.code === 200) {
        return normalizeTask(res.data.data)
      }
      return null
    } catch (err: any) {
      console.error('获取任务详情失败', err)
      return null
    }
  }

  async function remove(id: string) {
    loading.value = true
    error.value = null
    try {
      const res = await taskApi.delete(id)
      if (res.data.code !== 200) {
        throw new Error(res.data.message || '删除任务失败')
      }
      tasks.value = tasks.value.filter(t => t.id !== id)
    } catch (err: any) {
      error.value = err.message || '删除任务失败'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function startTask(id: string) {
    loading.value = true
    error.value = null
    try {
      await taskApi.start(id)
      await fetchList()
    } catch (err: any) {
      error.value = err.message || '启动任务失败'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function stopTask(id: string) {
    loading.value = true
    error.value = null
    try {
      await taskApi.stop(id)
      await fetchList()
    } catch (err: any) {
      error.value = err.message || '停止任务失败'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function fetchStats() {
    try {
      const res = await taskApi.getStats()
      if (res.data.code === 200) {
        stats.value = res.data.data
      }
    } catch (err: any) {
      console.error('获取统计数据失败', err)
    }
  }

  async function fetchProgress(id: string) {
    try {
      const res = await taskApi.getProgress(id)
      if (res.data.code === 200) {
        currentProgress.value = res.data.data
      }
    } catch (err: any) {
      console.error('获取进度失败', err)
    }
  }

  return {
    tasks,
    loading,
    error,
    stats,
    currentProgress,
    fetchList,
    fetchOne,
    create,
    update,
    remove,
    startTask,
    stopTask,
    fetchStats,
    fetchProgress
  }
})
