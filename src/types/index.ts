export interface DataSource {
  id: string
  name: string
  type: string
  host: string
  port: number
  credential_id?: string
  username: string
  password?: string
  created_at: string
  updated_at: string
  healthy?: boolean
  status?: 'healthy' | 'unhealthy' | 'pending'
}

export interface CreateDataSourceRequest {
  name: string
  type: string
  host: string
  port: number
  username: string
  password: string
  credential_id?: string
}

export interface TestConnectionRequest {
  host: string
  port: number
  username: string
  password: string
  database?: string
}

export interface Credential {
  id: string
  name: string
  type: string
  username: string
  password?: string
  permissions: string
  created_at: string
  updated_at: string
  used?: number
}

export interface CreateCredentialRequest {
  name: string
  type: string
  username: string
  password: string
  permissions: string
}

export type SyncMode = 'full' | 'incremental' | 'full_incremental'
export type TaskStatus = 'idle' | 'running' | 'stopped' | 'paused' | 'completed' | 'failed'
export type BatchModifyType = 'prefix' | 'suffix' | 'replace' | 'regex'
export type InitMode = 'drop' | 'truncate' | 'delete'
export type ErrorHandling = 'stop' | 'skip' | 'pause'

/** 表映射配置 */
export interface TableMapping {
  source_table: string
  target_table: string
  selected: boolean
  columns: string[]        // 空数组 = 同步全部字段
  columns_loaded: boolean  // 是否已加载字段列表
  column_list?: Array<{ name: string; type: string; is_primary: boolean }>
}

/** 库映射配置 */
export interface DatabaseMapping {
  source_db: string
  target_db: string
  expanded: boolean
  tables: TableMapping[]
  tables_loaded: boolean
}

/** 同步策略配置 */
export interface SyncConfig {
  error_strategy?: string        // skip / pause
  table_exists_strategy?: string // drop / truncate / append / structure_only
  sync_structure_only?: boolean
  binlog_position_mode?: string  // position / gtid
  table_timeout_minutes?: number
}

/** 运行时性能参数 */
export interface RuntimeConfig {
  batch_size?: number
  workers?: number
}

/** 任务配置（存 config JSON） */
export interface TaskConfig {
  database_mappings?: DatabaseMapping[]
  sync_config?: SyncConfig
  runtime?: RuntimeConfig
}

/** 任务对象 */
export interface SyncTask {
  id: string
  name: string
  sync_mode: SyncMode
  source_id: string
  target_id: string
  status: TaskStatus
  config: TaskConfig | string  // 可能是对象也可能是 JSON 字符串
  created_at: string
  updated_at: string
}

/** 创建任务请求 */
export interface CreateTaskRequest {
  name: string
  mode: SyncMode
  source_id: string
  target_id: string
  config?: TaskConfig
  remark?: string
}

/** 任务进度 */
export interface TaskProgress {
  task_id: string
  status: TaskStatus
  progress: number
  synced_rows: number
  total_rows: number
  current_table?: string
  message?: string
  updated_at: string
}

/** 任务统计 */
export interface TaskStats {
  total: number
  running: number
  stopped: number
  paused: number
  completed: number
  failed: number
}

/** SSE 事件 */
export interface SSEEvent {
  type: string
  data: any
  task_id?: string
  timestamp: string
}
