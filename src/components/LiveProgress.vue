<template>
  <section v-if="entries.length || unavailable" class="jobs" aria-live="polite">
    <div v-if="unavailable" class="warning">暂时无法获取在线调整进度，正在重试</div>
    <article v-for="{ task, job } in entries" :key="task.id">
      <header>
        <strong>{{ task.name }}</strong>
        <b :class="job.phase">{{ labels[job.phase] }}</b>
        <span v-if="job.tables">{{ job.completed }} / {{ job.tables }} 张表已校验</span>
      </header>
      <template v-if="job.phase === 'backfill'">
        <div>{{ job.table || '准备一致性快照' }}</div>
        <progress :value="job.total ? job.rows : undefined" :max="job.total || 1" />
        <div v-if="job.total">
          {{ job.rows.toLocaleString() }} / {{ job.total.toLocaleString() }} 行 · {{ Math.floor(job.rate).toLocaleString() }} 行/秒
          <span v-if="job.rows === job.total"> · 正在校验</span>
          <span v-else-if="job.rate"> · 本表写入预计还需 {{ duration((job.total - job.rows) / job.rate) }}</span>
        </div>
      </template>
      <div v-if="job.phase === 'catchup'">还有 {{ job.pending }} 组未追上切换时的源库位点</div>
      <div v-if="job.phase === 'failed'" class="warning">{{ job.error }}</div>
      <div v-if="['catchup','backfill'].includes(job.phase)" :class="{ warning: job.retention > 0 && job.elapsed >= job.retention * 0.8 }">
        已用 {{ duration(job.elapsed) }} · Binlog 自动过期时间 {{ job.retention > 0 ? duration(job.retention) : job.retention === 0 ? '未设置秒数' : '未知' }} · 日志提前清理可能需要重新补数
      </div>
    </article>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { taskApi, type LiveStatus } from '@/api/task'
import type { SyncTask } from '@/types'
const props = defineProps<{ tasks: SyncTask[] }>()
const emit = defineEmits<{ changed: [] }>()
const jobs = ref<Record<string, LiveStatus>>({})
const unavailable = ref(false)
const labels = { backfill: '全量补数中', catchup: '增量追赶中', normal: '正常同步中', failed: '在线调整失败' }
const entries = computed(() => props.tasks.map(task => ({ task, job: jobs.value[task.id] })).filter(item => item.job))
function duration(s: number) {
  return s >= 3600 ? (s / 3600).toFixed(1) + ' 小时' : s >= 60 ? Math.ceil(s / 60) + ' 分钟' : Math.ceil(s) + ' 秒'
}
let timer: number | undefined
let stopped = false
async function refresh() {
  try {
    const { data } = await taskApi.live()
    if (stopped) return
    if (data.code !== 200) throw new Error()
    unavailable.value = false
    const next = data.data
    const changed = props.tasks.some(t => next[t.id] && ['normal','catchup'].includes(next[t.id].phase) && (jobs.value[t.id]?.phase === 'backfill' || (next[t.id].version !== t.mapping_version && jobs.value[t.id]?.version !== next[t.id].version)))
    jobs.value = next
    if (changed) emit('changed')
  } catch { unavailable.value = true }
  finally { if (!stopped) timer = window.setTimeout(refresh, 2000) }
}
onMounted(refresh)
onUnmounted(() => { stopped = true; window.clearTimeout(timer) })
</script>

<style scoped>
.jobs { display:grid; gap:8px; max-height: 30vh; overflow:auto; flex-shrink:0 }
article { padding:12px 16px; background:var(--bg-card); border:1px solid var(--border-default); border-radius:10px; font-size:13px; line-height:1.8; overflow-wrap:anywhere }
header { display:flex; gap:12px; flex-wrap:wrap; align-items:center }
b { color:var(--violet-500) }
.normal { color:var(--healthy-green) }
.failed,.warning { color:var(--critical-red) }
progress { width:100%; height:8px; accent-color:var(--violet-500) }
</style>
