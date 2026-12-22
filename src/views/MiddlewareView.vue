<template>
  <main>
    <header>
      <div><h2>中间件监控</h2><small>{{ data ? '采样于 ' + time(data.sample) : '正在连接' }} · 每 10 秒刷新</small></div>
      <button :disabled="busy" @click="refresh">{{ busy ? '采样中…' : '立即刷新' }}</button>
    </header>
    <p v-if="error" class="alert" role="alert">无法获取最新状态，页面保留上一次采样。</p>
    <template v-if="data">
      <div class="cards">
        <article>
          <h3>管理库 · MySQL</h3>
          <strong :class="data.mysql.status">{{ label(data.mysql.status) }}</strong>
          <p>使用中 {{ data.mysql.busy ?? '—' }} · 已打开 {{ data.mysql.open ?? '—' }} / {{ data.mysql.limit || '不限' }}</p>
          <small>探测 {{ data.mysql.latency ?? '—' }} ms · 累计连接等待 {{ data.mysql.waits ?? '—' }} 次</small>
        </article>
        <article>
          <h3>日志 · VictoriaLogs</h3>
          <strong :class="data.logs.status">{{ label(data.logs.status) }}</strong>
          <p>已发送 {{ data.logs.sent ?? '—' }} · 待发送 {{ data.logs.pending ?? '—' }}</p>
          <small :class="{alert: data.logs.dropped}">本次运行丢弃 {{ data.logs.dropped ?? '—' }} 条</small>
        </article>
        <article>
          <h3>缓存 · Redis</h3>
          <strong :class="data.cache.status">{{ label(data.cache.status) }}</strong>
          <p v-if="['disabled','fallback'].includes(data.cache.status)">当前使用进程内缓存</p>
          <p v-else>连接 {{ data.cache.open }} · 空闲 {{ data.cache.idle }} · 超时 {{ data.cache.timeouts }}</p>
          <small>缓存用于进度和表状态</small>
        </article>
        <article>
          <h3>同步服务 · {{ Math.floor(data.uptime / 3600) }} 小时 {{ Math.floor(data.uptime / 60) % 60 }} 分钟</h3>
          <strong>{{ data.running }} 个运行任务</strong>
          <p :class="{alert:data.failed}">失败任务 {{ data.failed }} · 活跃分组 {{ data.groups.length }}</p>
          <small>Go 堆内存 {{ (data.heap / 1048576).toFixed(1) }} MiB · 协程 {{ data.goroutines }}</small>
        </article>
      </div>
      <section>
        <header><h3>增量消费分组</h3><small>Binlog 直连 · 无独立消息队列</small></header>
        <div class="scroll" v-if="data.groups.length">
          <table><thead><tr><th>任务 / 目标</th><th>表数</th><th>事务断点</th><th>写入 / 跳过</th><th>最近提交</th><th>重试</th></tr></thead>
            <tbody><tr v-for="g in data.groups" :key="g.task + '/' + g.key">
              <td>{{ data.tasks[g.task] || g.task }} / {{ names.get(g.target) || g.target }}</td><td>{{ g.tables }}</td>
              <td class="mono">{{ g.file ? g.file + ':' + g.position : '加载中' }}</td><td :class="{alert:g.skipped}">{{ g.applied }} / {{ g.skipped }}</td>
              <td>{{ time(g.updated) }}</td><td :class="{alert:g.retry}">{{ g.retry || '—' }}</td>
            </tr></tbody>
          </table>
        </div>
        <p v-else>当前没有运行中的增量消费分组</p>
      </section>
      <section>
        <header><h3>数据源 · {{ data.sources.length }}</h3><input v-model="filter" placeholder="按名称筛选" aria-label="筛选数据源"></header>
        <div class="scroll" v-if="data.sources.length">
          <table><thead><tr><th>名称</th><th>连通性</th><th>延迟</th><th>最近探测</th></tr></thead>
          <tbody><tr v-for="s in data.sources.filter(row => row.name.includes(filter))" :key="s.id">
            <td>{{ s.name }}</td><td :class="s.status">{{ label(s.status) }}</td><td>{{ s.status==='healthy' ? s.latency+' ms' : '—' }}</td><td>{{ time(s.checked) }}</td>
          </tr></tbody></table>
        </div>
        <p v-else>{{ data.mysql.status === 'healthy' ? '尚未配置数据源' : '管理库异常，无法获取数据源' }}</p>
      </section>
      <section>
        <header><h3>集中日志 · 近 24 小时</h3>
          <select v-model="level" @change="refresh" aria-label="日志级别" :disabled="busy">
            <option value="">全部级别</option><option value="error">错误</option><option value="warn">警告</option><option value="info">信息</option>
          </select>
        </header>
        <small>最近 100 条运行事件摘要 · 详细错误见任务日志</small>
        <p v-if="data.logs.status==='disabled'">未配置日志服务</p>
        <p v-else-if="logError" class="alert">暂时无法查询日志，请检查日志服务。</p>
        <div class="scroll" v-else-if="logs.length">
          <table><thead><tr><th>时间</th><th>级别</th><th>任务</th><th>事件</th></tr></thead>
            <tbody><tr v-for="(row,i) in logs" :key="i">
              <td>{{ time(row._time) }}</td><td :class="row.level">{{ row.level.toUpperCase() }}</td>
              <td>{{ data.tasks[row.task_id] || row.task_id || '系统' }}</td><td>{{ row._msg }}</td>
            </tr></tbody>
          </table>
        </div>
        <p v-else>暂无匹配日志</p>
      </section>
    </template>
  </main>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import axios from 'axios'
type Probe = {status:string}
interface Snapshot {
  sample:string; uptime:number; heap:number; goroutines:number; running:number; failed:number
  mysql:Probe & {busy:number;open:number;limit:number;latency:number;waits:number}
  cache:Probe & {open:number;idle:number;timeouts:number}
  logs:Probe & {sent:number;pending:number;dropped:number}
  sources:Array<Probe & {id:string;name:string;latency:number;checked:string}>
  groups:Array<{task:string;target:string;key:string;tables:number;file:string;position:number;applied:number;skipped:number;updated:string;retry:number}>
  tasks:Record<string,string>
}
type LogRow = {_time:string;_msg:string;task_id:string;level:string}
const data = ref<Snapshot>()
const names = computed(()=>new Map(data.value?.sources.map(s=>[s.id,s.name])))
const logs = ref<LogRow[]>([])
const level = ref('')
const filter = ref('')
const error = ref(false), logError = ref(false), busy = ref(false)
const client = axios.create({baseURL:'/api/v1/system',timeout:6000})
const labels:Record<string,string> = {healthy:'正常',unhealthy:'异常',disabled:'未启用',fallback:'已降级'}
const label = (key:string)=>labels[key] || '待检测'
const time = (t:string)=>t && !t.startsWith('0001') ? new Date(t).toLocaleString('zh-CN',{hour12:false}) : '—'
async function refresh(){
  if(busy.value) return
  busy.value = true
  try {
    const response = await client.get('/middleware')
    if(response.data.code !== 200) throw new Error()
    data.value = response.data.data
    error.value = false
    if(data.value?.logs.status==='healthy'){
      try {
        const result = await client.get('/logs',{params:{level:level.value}})
        if(result.data.code !== 200) throw new Error()
        logs.value = result.data.data.sort((a:LogRow,b:LogRow)=>Date.parse(b._time)-Date.parse(a._time))
        logError.value = false
      } catch { logError.value = true }
    } else logError.value = true
  } catch { error.value = true }
  finally { busy.value = false }
}
let timer:number
onMounted(()=>{refresh();timer=window.setInterval(refresh,10000)})
onUnmounted(()=>window.clearInterval(timer))
</script>

<style scoped>
main { padding:24px; display:grid; gap:16px; grid-template-columns:minmax(0,1fr); color:var(--text-primary) }
header { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap }
h2,h3 { margin:0; font-size:20px }
h3 { font-size:14px; font-weight:600 }
.cards { display:grid; grid-template-columns:repeat(auto-fit,minmax(216px,1fr)); gap:12px }
article,section { background:var(--bg-secondary); border:1px solid var(--border-default); border-radius:12px; padding:18px }
strong { display:block; margin:14px 0; font-size:21px }
p,td,th { font-size:13px; color:var(--text-secondary) }
small,th { color:var(--text-tertiary); font-size:12px }
small { display:inline-block; margin-top:6px }
table { border-collapse:collapse; width:100%; white-space:nowrap }
.scroll { overflow:auto; max-height:310px; margin-top:12px }
td,th { text-align:left; padding:10px 14px 10px 0; border-bottom:1px solid var(--border-default) }
th { position:sticky; top:0; background:var(--bg-secondary) }
.alert,.unhealthy,.error { color:var(--critical-red) }
.healthy { color:var(--healthy-green) }
.warn,.fallback { color:var(--warning-yellow) }
button,input,select { border-radius:6px; background:var(--bg-primary); color:var(--text-primary); border:1px solid var(--border-default); padding:7px 12px }
button { background:var(--violet-600); color:white; cursor:pointer }
</style>
