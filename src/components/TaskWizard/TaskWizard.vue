<template>
  <div class="modal-overlay">
    <div class="wizard-card">
      <!-- Header -->
      <div class="wizard-header">
        <div class="header-left">
          <h3 class="wizard-title">{{ online ? '在线调整增量同步' : editData ? '编辑同步任务' : '新建同步任务' }}</h3>
          <p v-if="online" class="wizard-sub">新增表先补数再追赶增量，移除表保留数据。修改字段请换用新目标表名。源和同步策略已锁定。</p>
          <p v-else class="wizard-sub">将 MySQL 数据同步到 MySQL</p>
        </div>
        <span v-if="!submitting" class="wizard-close" @click="$emit('close')">&#x2715;</span>
      </div>

      <!-- Stepper -->
      <div class="stepper">
        <div
          v-for="(step, idx) in steps"
          :key="idx"
          class="step"
          :class="{ active: currentStep === idx, completed: currentStep > idx }"
        >
          <div class="step-circle">{{ currentStep > idx ? '✓' : idx + 1 }}</div>
          <span class="step-label">{{ step }}</span>
          <div v-if="idx < steps.length - 1" class="step-line"></div>
        </div>
      </div>

      <!-- Step Content -->
      <div class="step-content">
        <!-- ====== Step 1: 数据源配置 ====== -->
        <div v-if="currentStep === 0" class="step-body">
          <div class="task-name-field">
            <label class="field-label">任务名称 <span class="required">*</span></label>
            <input v-model="form.name" class="field-input" placeholder="例如：用户数据同步" />
          </div>

          <div class="ds-layout">
            <!-- Source Panel -->
            <div class="ds-panel">
              <div class="ds-panel-header">
                <span class="ds-panel-title">源数据源</span>
                <span class="ds-panel-desc">选择数据同步的来源</span>
              </div>
              <div class="ds-list">
                <div
                  v-for="ds in datasources"
                  :key="ds.id"
                  class="ds-card"
                  :class="{ selected: form.source_id === ds.id }"
                  @click="selectSource(ds.id)"
                >
                  <span class="ds-dot" :class="{ healthy: ds.healthy }"></span>
                  <div class="ds-info">
                    <span class="ds-name">{{ ds.name }}</span>
                    <span class="ds-host mono">{{ ds.host }}:{{ ds.port }}</span>
                  </div>
                  <span v-if="form.source_id === ds.id" class="ds-check">&#x2713;</span>
                </div>
                <div v-if="datasources.length === 0" class="ds-empty">暂无数据源，请先创建</div>
              </div>
            </div>

            <!-- Arrow -->
            <div class="ds-arrow">&#x2192;</div>

            <!-- Target Panel -->
            <div class="ds-panel">
              <div class="ds-panel-header">
                <span class="ds-panel-title">目标数据源</span>
                <span class="ds-panel-desc">选择数据同步的目的地（可多选）</span>
              </div>
              <div class="ds-list">
                <div
                  v-for="ds in targetDatasources"
                  :key="ds.id"
                  class="ds-card"
                  :class="{ selected: form.target_ids.includes(ds.id) }"
                  @click="toggleTarget(ds.id)"
                >
                  <span class="ds-dot" :class="{ healthy: ds.healthy }"></span>
                  <div class="ds-info">
                    <span class="ds-name">{{ ds.name }}</span>
                    <span class="ds-host mono">{{ ds.host }}:{{ ds.port }}</span>
                  </div>
                  <span v-if="form.target_ids.includes(ds.id)" class="ds-check">&#x2713;</span>
                </div>
                <div v-if="form.source_id && targetDatasources.length === 0" class="ds-empty">没有可选的目标数据源</div>
                <div v-if="!form.source_id" class="ds-empty">请先选择源数据源</div>
              </div>
            </div>
          </div>
        </div>

        <!-- ====== Step 2: 库表配置（穿梭框） ====== -->
        <div v-if="currentStep === 1" class="step-body">
          <!-- 多目标 Tab 栏 -->
          <div v-if="form.target_ids.length > 1" class="target-tabs">
            <div
              v-for="tid in form.target_ids"
              :key="tid"
              class="target-tab"
              :class="{ active: activeTarget === tid }"
              @click="activeTarget = tid"
            >
              <span class="target-tab-name">{{ getDSName(tid) }}</span>
              <span class="target-tab-count">{{ (perTargetMappings[tid] || []).reduce((s, d) => s + d.tables.length, 0) }}表</span>
            </div>
          </div>

          <!-- Warning: 未选择任何表 -->
          <div v-if="totalSelectedTableCount === 0" class="warning-banner">
            ⚠️ 请从左侧源库中选择要同步的库/表，点击 ▶ 添加到右侧目标库
          </div>

          <!-- 穿梭框主体 -->
          <div class="transfer-shell">
            <!-- 左侧：源库 -->
            <div class="transfer-panel">
              <div class="transfer-header">
                <div class="transfer-title">
                  <span class="transfer-icon">📦</span>
                  <span>源库</span>
                </div>
                <div class="transfer-counter">
                  <button class="btn-select-all" @click="selectAllTables" title="全选所有库表">全选</button>
                  {{ databaseMappings.length }} 个库 / {{ availableTables }} 张表
                </div>
              </div>
              <div class="transfer-search">
                <input v-model="sourceSearch" class="transfer-search-input" placeholder="🔍 搜索库/表" />
              </div>
              <div class="transfer-body">
                <div v-if="loadingTree" class="tree-loading">加载中...</div>
                <template v-else-if="filteredSourceTree.length === 0">
                  <div class="transfer-empty">没有可用的库/表</div>
                </template>
                <template v-else>
                  <div v-for="db in filteredSourceTree" :key="db.source_db" class="transfer-db-group">
                    <div class="transfer-db-row" :class="{ 'transfer-db-row-partial': isInSelectedMappingsAny(db) }">
                      <div class="transfer-check">
                        <input
                          type="checkbox"
                          :checked="isSourceDbAllChecked(db)"
                          :indeterminate.prop="isSourceDbPartial(db)"
                          @click.stop
                          @change.stop="toggleSourceDb(db)"
                        />
                        <span class="tree-expand" @click.stop="toggleExpand(db)">{{ db.expanded ? '\u25BC' : '\u25B6' }}</span>
                        <span class="transfer-db-name"><svg class="icon-db" viewBox="0 0 16 16"><ellipse cx="8" cy="4" rx="6" ry="2.5" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M2 4v8c0 1.38 2.69 2.5 6 2.5s6-1.12 6-2.5V4" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M2 8c0 1.38 2.69 2.5 6 2.5s6-1.12 6-2.5" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.5"/></svg> {{ db.source_db }}</span>
                        <span class="transfer-db-count">
                          <template v-if="isInSelectedMappingsAny(db)">{{ dbTableCount(selectedMappings.find(d => d.source_db === db.source_db)!) }}/</template>{{ db.tables.length }}
                        </span>
                      </div>
                    </div>
                    <div v-if="db.expanded && db.tables.length > 0" class="transfer-tbl-list">
                      <div
                        v-for="tbl in filteredTablesOf(db)"
                        :key="tbl.source_table"
                        class="transfer-tbl-row"
                        :class="{ 'transfer-tbl-row-selected': tbl.selected }"
                      >
                        <input
                          type="checkbox"
                          :checked="isSourceTableChecked(db, tbl) || isInSelectedMappings(db, tbl)"
                          :disabled="isInSelectedMappings(db, tbl)"
                          @click.stop
                          @change.stop="toggleSourceTable(db, tbl)"
                        />
                        <span class="transfer-tbl-name"><svg class="icon-tbl" viewBox="0 0 16 16"><rect x="1" y="1" width="14" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.2"/><line x1="1" y1="5" x2="15" y2="5" stroke="currentColor" stroke-width="1.2"/><line x1="1" y1="9" x2="15" y2="9" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><line x1="6" y1="1" x2="6" y2="15" stroke="currentColor" stroke-width="1.2" opacity="0.5"/></svg>{{ tbl.source_table }}</span>
                        <span v-if="isInSelectedMappings(db, tbl)" class="transfer-tbl-tag">已添加</span>
                        <span v-else-if="isSourceTableChecked(db, tbl)" class="transfer-tbl-tag">待添加</span>
                      </div>
                    </div>
                  </div>
                </template>
              </div>
            </div>

            <!-- 中间：穿梭按钮 -->
            <div class="transfer-actions">
              <button class="transfer-btn" :disabled="selectedSourceItems.length === 0" @click="addToTarget">
                <span class="transfer-btn-icon">▶</span>
                <span class="transfer-btn-label">添加</span>
                <span v-if="selectedSourceItems.length > 0" class="transfer-btn-count">{{ selectedSourceItems.length }}</span>
              </button>
              <button class="transfer-btn transfer-btn-remove" :disabled="!hasSelectedOnRight" @click="removeFromTarget">
                <span class="transfer-btn-icon">◀</span>
                <span class="transfer-btn-label">移除</span>
                <span v-if="hasSelectedOnRight" class="transfer-btn-count">{{ selectedCountOnRight }}</span>
              </button>
            </div>

            <!-- 右侧：目标库（已选） -->
            <div class="transfer-panel">
              <div class="transfer-header">
                <div class="transfer-title">
                  <span class="transfer-icon">🎯</span>
                  <span>目标库（已选）</span>
                </div>
                <div class="transfer-counter">
                  {{ targetMappings.length }} 个库 / {{ selectedTableCount }} 张表
                </div>
              </div>
              <div class="transfer-search">
                <input v-model="targetSearch" class="transfer-search-input" placeholder="🔍 搜索已选库/表" />
              </div>
              <div class="transfer-body">
                <div v-if="targetMappings.length === 0" class="transfer-empty">
                  👈 从左侧选择要同步的库/表
                </div>
                <template v-else>
                  <div v-for="db in filteredTargetTree" :key="db.source_db" class="transfer-db-group">
                    <div class="transfer-db-row" @click.stop="toggleRightExpand(db)">
                      <div class="transfer-check">
                        <input
                          type="checkbox"
                          :checked="isTargetDbAllChecked(db)"
                          :indeterminate.prop="isTargetDbPartial(db)"
                          @click.stop
                          @change.stop="toggleTargetDb(db)"
                        />
                        <span class="tree-expand" @click.stop="toggleRightExpand(db)">{{ isRightExpanded(db) ? '▼' : '▶' }}</span>
                        <span class="transfer-db-name"><svg class="icon-db" viewBox="0 0 16 16"><ellipse cx="8" cy="4" rx="6" ry="2.5" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M2 4v8c0 1.38 2.69 2.5 6 2.5s6-1.12 6-2.5V4" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M2 8c0 1.38 2.69 2.5 6 2.5s6-1.12 6-2.5" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.5"/></svg>
                          <template v-if="editingDbSourceName === db.source_db">
                            <input class="db-name-edit-input" v-model="editingDbNameValue" @blur="saveEditDbName(db)" @keydown.enter="saveEditDbName(db)" @keydown.escape="cancelEditDbName" @click.stop />
                          </template>
                          <template v-else>
                            {{ db.target_db }}<span v-if="db.target_db !== db.source_db" class="transfer-orig-hint">（原名：{{ db.source_db }}）</span>
                          </template>
                        </span>
                        <span class="transfer-db-count">({{ dbTableCount(db) }})</span>
                      </div>
                      <button class="action-icon" @click.stop="startEditDbName(db)" title="修改库名"><svg class="icon-edit" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2.5l3.5 3.5L5 14.5H1.5V11z"/><path d="M8.5 4l3.5 3.5"/></svg></button>
                      <button class="transfer-row-remove" @click.stop="removeTargetDb(db)" title="移除此库">🗑️</button>
                    </div>
                    <div v-if="isRightExpanded(db) && dbTableCount(db) > 0" class="transfer-tbl-list">
                      <div
                        v-for="tbl in db.tables"
                        :key="tbl.source_table"
                        class="transfer-tbl-row transfer-tbl-row-target"
                      >
                        <input
                          type="checkbox"
                          :checked="isTargetTableChecked(db, tbl)"
                          @change="toggleTargetTable(db, tbl)"
                        />
                        <span class="transfer-tbl-name"><svg class="icon-tbl" viewBox="0 0 16 16"><rect x="1" y="1" width="14" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.2"/><line x1="1" y1="5" x2="15" y2="5" stroke="currentColor" stroke-width="1.2"/><line x1="1" y1="9" x2="15" y2="9" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><line x1="6" y1="1" x2="6" y2="15" stroke="currentColor" stroke-width="1.2" opacity="0.5"/></svg>
                          <template v-if="editingTblKey === db.source_db + '.' + tbl.source_table">
                            <input class="db-name-edit-input" v-model="editingTblNameValue" @blur="saveEditTblName(db, tbl)" @keydown.enter="saveEditTblName(db, tbl)" @keydown.escape="cancelEditTblName" @click.stop />
                          </template>
                          <template v-else>
                            {{ tbl.target_table }}<span v-if="tbl.target_table !== tbl.source_table" class="transfer-orig-hint">（原名：{{ tbl.source_table }}）</span>
                          </template>
                        </span>
                        <span v-if="tbl.columns.length > 0" class="field-badge">{{ tbl.columns.length }}字段</span>
                        <button class="action-icon" @click.stop="startEditTblName(db, tbl)" title="修改表名"><svg class="icon-edit" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2.5l3.5 3.5L5 14.5H1.5V11z"/><path d="M8.5 4l3.5 3.5"/></svg></button>
                        <button class="action-icon" @click.stop="openFieldSelector(db, tbl)" title="选择字段">⚙</button>
                        <button class="transfer-row-remove" @click="removeTargetTable(db, tbl)" title="移除此表">×</button>
                      </div>
                    </div>
                  </div>
                </template>
              </div>
            </div>
          </div>

          <!-- 已选操作工具栏 -->
          <div v-if="targetMappings.length > 0" class="tree-toolbar">
            <div class="tree-stats">
              已选 <strong>{{ selectedDbCount }}</strong> 个库，<strong>{{ selectedTableCount }}</strong> 张表
            </div>
            <div class="tree-actions">
              <button class="btn-batch" @click="openBatchModify('db')">批量修改库名</button>
              <button class="btn-batch" @click="openBatchModify('table')">批量修改表名</button>
            </div>
          </div>
        </div>

        <!-- ====== Step 3: 同步配置 ====== -->
        <div v-if="currentStep === 2" :inert="online" class="step-body">
          <div class="config-section">
            <label class="config-section-title">同步逻辑 <span class="required">*</span></label>
            <div class="config-options">
              <div class="config-option" :class="{ active: form.sync_mode === 'full' }" @click="form.sync_mode = 'full'">
                <span class="config-option-name">全量同步</span>
                <span class="config-option-desc">复制整张表结构与数据</span>
              </div>
              <div class="config-option" :class="{ active: form.sync_mode === 'incremental' }" @click="form.sync_mode = 'incremental'; if (['append','structure_only'].includes(form.init_mode)) form.init_mode = 'truncate'">
                <span class="config-option-name">增量同步</span>
                <span class="config-option-desc">首次全量，后续从已提交位点继续</span>
              </div>
            </div>
          </div>

          <div class="config-section">
            <label class="config-section-title">初始化逻辑 <span class="required">*</span></label>
            <div class="config-options">
              <div class="config-option" :class="{ active: form.init_mode === 'drop' }" @click="form.init_mode = 'drop'">
                <span class="config-option-name">DROP</span>
                <span class="config-option-desc">删除目标表和数据后重建</span>
              </div>
              <div class="config-option" :class="{ active: form.init_mode === 'truncate' }" @click="form.init_mode = 'truncate'">
                <span class="config-option-name">TRUNCATE</span>
                <span class="config-option-desc">清空表数据，保留表结构</span>
              </div>
              <div class="config-option" :class="{ active: form.init_mode === 'delete' }" @click="form.init_mode = 'delete'">
                <span class="config-option-name">DELETE</span>
                <span class="config-option-desc">逐行删除数据</span>
              </div>
              <div v-if="form.sync_mode === 'full'" class="config-option" :class="{ active: form.init_mode === 'append' }" @click="form.init_mode = 'append'">
                <span class="config-option-name">APPEND</span>
                <span class="config-option-desc">保留原有数据，追加写入</span>
              </div>
              <div v-if="form.sync_mode === 'full'" class="config-option" :class="{ active: form.init_mode === 'structure_only' }" @click="form.init_mode = 'structure_only'">
                <span class="config-option-name">仅结构</span>
                <span class="config-option-desc">删除目标表并重建空表</span>
              </div>
            </div>
          </div>

          <div class="config-section">
            <div class="sync-tuning">
              <label v-if="form.sync_mode !== 'full'">断点模式 <select v-model="form.position"><option value="position">文件位点</option><option value="gtid">GTID</option></select></label>
              <label>并发数 <input v-model.number="form.workers" type="number" min="0" max="32"></label>
              <label>每批行数 <input v-model.number="form.batch" type="number" min="0"></label>
              <label>单表超时（分钟） <input v-model.number="form.timeout" type="number" min="0"></label>
            </div>
            <p class="config-option-desc">0 表示自动选择并发和批次，超时为 0 表示不限时。跳过错误会遗漏数据，增量按整个事务跳过。</p>
            <label class="config-section-title">遇错处理 <span class="required">*</span></label>
            <div class="config-options">
              <div class="config-option" :class="{ active: form.error_handling === 'stop' }" @click="form.error_handling = 'stop'">
                <span class="config-option-name">停止任务</span>
                <span class="config-option-desc">写入失败时停止，增量可重试恢复</span>
              </div>
              <div class="config-option" :class="{ active: form.error_handling === 'skip' }" @click="form.error_handling = 'skip'">
                <span class="config-option-name">跳过错误</span>
                <span class="config-option-desc">跳过出错记录，继续同步</span>
              </div>
            </div>
          </div>
        </div>

        <!-- ====== Step 4: 配置确认 ====== -->
        <div v-if="currentStep === 3" class="step-body">
          <section v-if="online" class="confirm-section">
            <h4 class="confirm-title">映射变更 · {{ changes.length }} 张表</h4>
            <div class="changes">
              <div v-for="row in changes" :key="row.key" class="change">
                <b :data-kind="row.kind">{{ row.kind }}</b>
                <span>{{ row.name }}<br>{{ row.detail }}</span>
              </div>
            </div>
            <p role="status" :class="{ conflict: issue }">{{ issue || (checked ? '预检查通过。移除的表会保留目标数据，提交后可关闭页面。' : '正在检查目标表冲突和字段映射…') }}</p>
          </section>
          <!-- Source/Target Info -->
          <div class="confirm-section">
            <h4 class="confirm-title">数据源信息</h4>
            <div class="confirm-ds-layout">
              <div class="confirm-ds-card">
                <span class="confirm-ds-label">源</span>
                <span class="confirm-ds-name">{{ getDSName(form.source_id) }}</span>
                <span class="confirm-ds-host mono">{{ getDSHost(form.source_id) }}</span>
              </div>
              <span class="confirm-ds-arrow">&#x2192;</span>
              <div class="confirm-ds-card" v-if="form.target_ids.length <= 2">
                <template v-for="tid in form.target_ids" :key="tid">
                  <div style="margin-bottom: 4px;">
                    <span class="confirm-ds-label">目标</span>
                    <span class="confirm-ds-name">{{ getDSName(tid) }}</span>
                    <span class="confirm-ds-host mono">{{ getDSHost(tid) }}</span>
                  </div>
                </template>
              </div>
              <div class="confirm-ds-card" v-else>
                <span class="confirm-ds-label">目标</span>
                <span class="confirm-ds-name">{{ form.target_ids.length }} 个目标</span>
                <span class="confirm-ds-host mono">{{ form.target_ids.map(id => getDSName(id)).join(', ') }}</span>
              </div>
            </div>
          </div>

          <!-- Sync Range (per target) -->
          <div class="confirm-section">
            <h4 class="confirm-title">同步范围</h4>
            <div class="confirm-stats">
              <div class="confirm-stat">
                <span class="stat-number">{{ form.target_ids.length }}</span>
                <span class="stat-label">个目标</span>
              </div>
              <div class="confirm-stat">
                <span class="stat-number">{{ totalSelectedTableCount }}</span>
                <span class="stat-label">张表（总计）</span>
              </div>
            </div>
            <div class="confirm-details">
              <div v-for="tid in form.target_ids" :key="tid" class="detail-db">
                <div class="detail-db-header">
                  <span class="detail-db-name">{{ getDSName(tid) }}</span>
                  <span class="detail-badge">{{ (perTargetMappings[tid] || []).reduce((s, d) => s + d.tables.length, 0) }} 张表</span>
                </div>
                <div class="detail-tables">
                  <span
                    v-for="(db, dbIdx) in (perTargetMappings[tid] || [])"
                    :key="dbIdx"
                    class="detail-table"
                  >
                    <span class="mono">{{ db.source_db }}.{{ db.tables.length > 1 ? db.tables.length + '表' : (db.tables[0]?.source_table || '') }}</span>
                    <span v-if="db.target_db !== db.source_db" class="detail-badge sm">改名</span>
                  </span>
                </div>
              </div>
            </div>
          </div>

          <!-- Sync Config -->
          <div class="confirm-section">
            <h4 class="confirm-title">同步配置</h4>
            <div class="confirm-config-list">
              <div class="confirm-config-row">
                <span class="confirm-config-label">同步逻辑</span>
                <span class="confirm-config-value">{{ getSyncModeText(form.sync_mode) }}</span>
              </div>
              <div class="confirm-config-row">
                <span class="confirm-config-label">初始化方式</span>
                <span class="confirm-config-value">{{ getInitModeText(form.init_mode) }}</span>
              </div>
              <div class="confirm-config-row">
                <span class="confirm-config-label">遇错处理</span>
                <span class="confirm-config-value">{{ getErrorHandlingText(form.error_handling) }}</span>
              </div>
              <div class="confirm-config-row">
                <span class="confirm-config-label">性能参数</span>
                <span class="confirm-config-value">自动优化（动态批次 + 自适应并发）</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Footer -->
      <div class="wizard-footer">
        <button v-if="currentStep > 0 && !submitting" class="btn-back" @click="currentStep--">&#x2190; 上一步</button>
        <div class="footer-right">
          <button class="btn-cancel" @click="$emit('close')">取消</button>
          <button v-if="currentStep < steps.length - 1" class="btn-next" @click="nextStep" :disabled="!canProceed">
            下一步&#x2192;
          </button>
          <button
            v-if="currentStep === steps.length - 1"
            class="btn-start"
            @click="handleSubmit"
            :disabled="!isValid || submitting || (online && !checked)"
          >
            {{ submitting ? (online ? '正在提交…' : '保存中…') : online ? '提交后台调整' : editData ? '保存修改' : '确认创建' }}
          </button>
        </div>
      </div>

      <!-- ====== Batch Modify Dialog ====== -->
      <div v-if="batchDialog.visible" class="sub-overlay" @click.self="batchDialog.visible = false">
        <div class="sub-dialog">
          <h4 class="sub-dialog-title">{{ batchDialog.target === 'db' ? '批量修改库名' : '批量修改表名' }}</h4>
          <p class="sub-dialog-desc">仅对已选中的{{ batchDialog.target === 'db' ? '库' : '表' }}生效</p>
          <div class="batch-options">
            <label class="batch-radio">
              <input type="radio" v-model="batchDialog.type" value="prefix" />
              <span>添加前缀</span>
            </label>
            <label class="batch-radio">
              <input type="radio" v-model="batchDialog.type" value="suffix" />
              <span>添加后缀</span>
            </label>
            <label class="batch-radio">
              <input type="radio" v-model="batchDialog.type" value="replace" />
              <span>匹配替换</span>
            </label>
          </div>
          <div class="batch-inputs">
            <div v-if="batchDialog.type === 'replace'" class="batch-input-row">
              <input v-model="batchDialog.replaceFrom" class="batch-input" placeholder="匹配内容" />
              <span class="batch-arrow">&#x2192;</span>
              <input v-model="batchDialog.value" class="batch-input" placeholder="替换为（留空即删除）" />
            </div>
            <div v-else class="batch-input-row">
              <input v-model="batchDialog.value" class="batch-input" :placeholder="batchDialog.type === 'prefix' ? '前缀内容' : '后缀内容'" />
            </div>
          </div>
          <div class="sub-dialog-actions">
            <button class="btn-cancel" @click="batchDialog.visible = false">取消</button>
            <button class="btn-next" @click="applyBatchModify">应用</button>
          </div>
        </div>
      </div>

      <!-- ====== Field Selector Dialog ====== -->
      <div v-if="fieldDialog.visible" class="sub-overlay" @click.self="fieldDialog.visible = false">
        <div class="sub-dialog field-dialog">
          <h4 class="sub-dialog-title">选择同步字段</h4>
          <p class="sub-dialog-desc mono">{{ fieldDialog.dbName }}.{{ fieldDialog.tableName }}</p>
          <div class="field-toolbar">
            <button class="btn-batch sm" @click="selectAllFields">全选</button>
            <button class="btn-batch sm" @click="clearFields">清空</button>
            <span class="field-count-text">已选{{ tempColumns.length }} / {{ fieldDialog.columns.length }}</span>
          </div>
          <div class="field-list">
            <label v-for="col in fieldDialog.columns" :key="col.name" class="field-item" :class="{ 'field-item-pk': col.is_primary }">
              <input type="checkbox" :value="col.name" v-model="tempColumns" :disabled="col.is_primary" />
              <span class="field-name mono">{{ col.name }}</span>
              <span class="field-type mono">{{ col.type }}</span>
              <span v-if="col.is_primary" class="field-pk">PK</span>
            </label>
          </div>
          <div class="sub-dialog-actions">
            <button class="btn-cancel" @click="fieldDialog.visible = false">取消</button>
            <button class="btn-next" @click="applyFields">确认</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, nextTick, watch } from 'vue'
import { taskApi } from '@/api/task'
import { datasourceApi } from '@/api/datasource'
import type { DataSource, SyncTask, CreateTaskRequest, DatabaseMapping, TableMapping, BatchModifyType, InitMode, ErrorHandling } from '@/types'
import { toastMessage } from '@/utils/dialog'

const props = defineProps<{
  editData?: SyncTask | null
}>()

const emit = defineEmits<{
  close: []
  saved: []
}>()

// ==================== State ====================
const online = computed(() => props.editData?.status === 'running')
let originalConfig: SyncTask['config']
const currentStep = ref(0)
const submitting = ref(false)
const datasources = ref<DataSource[]>([])
const loadingTree = ref(false)
const showDetails = ref(false)
const editingDb = ref(-1)
const editingTable = ref('')

// 穿梭框状态
const sourceSearch = ref('')
const targetSearch = ref('')
interface SourceSelection { db: string; table: string | null }
interface TargetSelection { db: string; table: string | null }
const selectedSourceItems = ref<SourceSelection[]>([])
// 右侧已选：当前激活目标的库表映射
const selectedMappings = computed({
  get: () => {
    const tid = activeTarget.value
    if (!tid) return [] as DatabaseMapping[]
    if (!perTargetMappings.value[tid]) {
      perTargetMappings.value[tid] = []
    }
    return perTargetMappings.value[tid]
  },
  set: (val: DatabaseMapping[]) => {
    const tid = activeTarget.value
    if (tid) perTargetMappings.value[tid] = val
  }
})
// 右侧面板独立的折叠状态
const rightExpanded = ref(new Set<string>())
// 库名单行编辑状态
const editingDbSourceName = ref<string | null>(null)
const editingDbNameValue = ref('')

function startEditDbName(db: DatabaseMapping) {
  editingDbSourceName.value = db.source_db
  editingDbNameValue.value = db.target_db
  nextTick(() => {
    const input = document.querySelector<HTMLInputElement>('.db-name-edit-input')
    if (input) { input.focus(); input.select() }
  })
}

function saveEditDbName(db: DatabaseMapping) {
  const v = editingDbNameValue.value.trim()
  if (v && v !== db.target_db) {
    db.target_db = v
  }
  editingDbSourceName.value = null
}

function cancelEditDbName() {
  editingDbSourceName.value = null
}

// 表名单行编辑状态
const editingTblKey = ref<string | null>(null)
const editingTblNameValue = ref('')

function startEditTblName(db: DatabaseMapping, tbl: TableMapping) {
  editingTblKey.value = db.source_db + '.' + tbl.source_table
  editingTblNameValue.value = tbl.target_table
  nextTick(() => {
    const input = document.querySelector<HTMLInputElement>('.db-name-edit-input')
    if (input) { input.focus(); input.select() }
  })
}

function saveEditTblName(db: DatabaseMapping, tbl: TableMapping) {
  const v = editingTblNameValue.value.trim()
  if (v && v !== tbl.target_table) {
    tbl.target_table = v
  }
  editingTblKey.value = null
}

function cancelEditTblName() {
  editingTblKey.value = null
}
function isRightExpanded(db: DatabaseMapping): boolean {
  return rightExpanded.value.has(db.source_db)
}
function toggleRightExpand(db: DatabaseMapping) {
  const s = new Set(rightExpanded.value)
  if (s.has(db.source_db)) {
    s.delete(db.source_db)
  } else {
    s.add(db.source_db)
  }
  rightExpanded.value = s
}

const steps = ['数据源配置', '库表配置', '同步配置', '配置确认']

const form = ref({
  name: '',
  source_id: '',
  target_ids: [] as string[],
  sync_mode: 'full' as string,
  init_mode: 'drop' as string,
  position: 'position',
  workers: 0,
  batch: 0,
  timeout: 0,
  error_handling: 'stop' as string,
  config: {
    database_mappings: [] as DatabaseMapping[]
  }
})

// 多目标独立映射：每个目标一套 selectedMappings
const perTargetMappings = ref<Record<string, DatabaseMapping[]>>({})
const activeTarget = ref('')  // 当前激活的目标 tab

// Batch dialog state
const batchDialog = ref({
  visible: false,
  target: 'db' as 'db' | 'table',
  type: 'prefix' as BatchModifyType,
  value: '',
  replaceFrom: ''
})

// Field dialog state
const fieldDialog = ref({
  visible: false,
  dbName: '',
  tableName: '',
  columns: [] as Array<{ name: string; type: string; is_primary: boolean }>,
  targetDb: null as DatabaseMapping | null,
  targetTable: null as TableMapping | null
})
const tempColumns = ref<string[]>([])

// ==================== Computed ====================
const targetDatasources = computed(() =>
  datasources.value.filter(ds => ds.id !== form.value.source_id)
)

const databaseMappings = computed(() => form.value.config.database_mappings)

const selectedDatabases = computed(() =>
  selectedMappings.value.filter(db => db.tables.length > 0)
)

// 库的实际表数
function dbTableCount(db: DatabaseMapping): number {
  return db.tables.length
}

const selectedDbCount = computed(() => selectedDatabases.value.length)

const selectedTableCount = computed(() =>
  selectedMappings.value.reduce((sum, db) => sum + db.tables.length, 0)
)

// 所有目标的总表数（用于提交验证）
const totalSelectedTableCount = computed(() => {
  let total = 0
  for (const tid of form.value.target_ids) {
    const mappings = perTargetMappings.value[tid] || []
    total += mappings.reduce((sum, db) => sum + db.tables.length, 0)
  }
  return total
})

// 切换目标多选
function toggleTarget(id: string) {
  const idx = form.value.target_ids.indexOf(id)
  if (idx >= 0) {
    form.value.target_ids.splice(idx, 1)
    // 如果取消的是当前激活目标，切换到第一个
    if (activeTarget.value === id) {
      activeTarget.value = form.value.target_ids[0] || ''
    }
  } else {
    form.value.target_ids.push(id)
    // 新选中的目标自动激活
    activeTarget.value = id
    // 确保该目标有空的映射数组
    if (!perTargetMappings.value[id]) {
      perTargetMappings.value[id] = []
    }
  }
}

const canProceed = computed(() => {
  if (currentStep.value === 0) return form.value.name && form.value.source_id && form.value.target_ids.length > 0
  if (currentStep.value === 1) return totalSelectedTableCount.value > 0
  if (currentStep.value === 2) return form.value.sync_mode && form.value.init_mode && form.value.error_handling
  return true
})

const isValid = computed(() =>
  form.value.name &&
  form.value.source_id &&
  form.value.target_ids.length > 0 &&
  totalSelectedTableCount.value > 0 &&
  form.value.sync_mode &&
  form.value.init_mode &&
  form.value.error_handling
)

// ==================== Transfer Computed ====================
// 右侧已选（独立数据，提交时直接发送这个）
const targetMappings = computed(() => selectedMappings.value)

// 右侧是否有表被勾选（用于移除按钮）
const hasSelectedOnRight = computed(() =>
  selectedMappings.value.some(db => db.tables.some(t => t.selected))
)

// 右侧已勾选的数量
const selectedCountOnRight = computed(() => {
  let count = 0
  for (const db of selectedMappings.value) {
    count += db.tables.filter(t => t.selected).length
  }
  return count
})

// 左侧可见的表：未被勾选的表
const availableTables = computed<number>(() => {
  let count = 0
  for (const db of databaseMappings.value) {
    for (const tbl of db.tables) {
      if (!tbl.selected) count++
    }
  }
  return count
})

function isDbInTarget(sourceDb: string): boolean {
  return selectedMappings.value.some(d => d.source_db === sourceDb)
}

// 左侧：过滤搜索（即使已勾选也展示）
const filteredSourceTree = computed(() => {
  const q = sourceSearch.value.trim().toLowerCase()
  return databaseMappings.value.filter(db => {
    if (!q) return true
    if (db.source_db.toLowerCase().includes(q)) return true
    return db.tables.some(t => t.source_table.toLowerCase().includes(q))
  })
})

// 右侧：过滤搜索
const filteredTargetTree = computed(() => {
  const q = targetSearch.value.trim().toLowerCase()
  return targetMappings.value.filter(db => {
    if (!q) return true
    if (db.source_db.toLowerCase().includes(q)) return true
    return db.tables.some(t => t.source_table.toLowerCase().includes(q))
  })
})

function filteredTablesOf(db: DatabaseMapping) {
  const q = sourceSearch.value.trim().toLowerCase()
  if (!q) return db.tables
  return db.tables.filter(t => t.source_table.toLowerCase().includes(q))
}

// 左侧库是否全选（待添加 + 已添加）
function isSourceDbAllChecked(db: DatabaseMapping): boolean {
  if (db.tables.length === 0) return false
  return db.tables.every(t => isSourceTableChecked(db, t) || isInSelectedMappings(db, t))
}

function isSourceDbPartial(db: DatabaseMapping): boolean {
  if (db.tables.length === 0) return false
  const checked = db.tables.filter(t => isSourceTableChecked(db, t) || isInSelectedMappings(db, t)).length
  return checked > 0 && checked < db.tables.length
}

function hasAnySelected(db: DatabaseMapping): boolean {
  return isInSelectedMappingsAny(db)
}

function isInSelectedMappingsAny(db: DatabaseMapping): boolean {
  return selectedMappings.value.some(d => d.source_db === db.source_db && d.tables.length > 0)
}

// 左侧表是否在 selectedSourceItems 中
function isSourceTableChecked(db: DatabaseMapping, tbl: TableMapping): boolean {
  return selectedSourceItems.value.some(s => s.db === db.source_db && s.table === tbl.source_table)
}

// 检查表是否已存在于右侧 selectedMappings 中
function isInSelectedMappings(db: DatabaseMapping, tbl: TableMapping): boolean {
  return selectedMappings.value.some(d =>
    d.source_db === db.source_db &&
    d.tables.some(t => t.source_table === tbl.source_table)
  )
}

function toggleSourceDb(db: DatabaseMapping) {
  // 操作 selectedSourceItems（待添加），不直接操作 selectedMappings
  const allChecked = isSourceDbAllChecked(db)
  for (const tbl of db.tables) {
    const idx = selectedSourceItems.value.findIndex(s => s.db === db.source_db && s.table === tbl.source_table)
    if (allChecked && idx >= 0) {
      selectedSourceItems.value.splice(idx, 1)
    } else if (!allChecked && idx < 0) {
      selectedSourceItems.value.push({ db: db.source_db, table: tbl.source_table })
    }
  }
}

function selectAllTables() {
  // 把所有未被右侧已选的表加入 selectedSourceItems
  selectedSourceItems.value = []
  for (const db of databaseMappings.value) {
    for (const tbl of db.tables) {
      if (!isInSelectedMappings(db, tbl)) {
        selectedSourceItems.value.push({ db: db.source_db, table: tbl.source_table })
      }
    }
  }
}

function toggleSourceTable(db: DatabaseMapping, tbl: TableMapping) {
  // 操作 selectedSourceItems（待添加），不直接操作 selectedMappings
  const idx = selectedSourceItems.value.findIndex(s => s.db === db.source_db && s.table === tbl.source_table)
  if (idx >= 0) {
    selectedSourceItems.value.splice(idx, 1)
  } else {
    selectedSourceItems.value.push({ db: db.source_db, table: tbl.source_table })
  }
}

function addToTarget() {
  if (selectedSourceItems.value.length === 0) return
  // 按 db 分组
  const grouped: Record<string, string[]> = {}
  for (const item of selectedSourceItems.value) {
    if (!grouped[item.db]) grouped[item.db] = []
    if (item.table) grouped[item.db].push(item.table)
  }

  for (const [dbName, tables] of Object.entries(grouped)) {
    const srcDb = databaseMappings.value.find(d => d.source_db === dbName)
    if (!srcDb) continue

    // 取已有的或新建
    let targetDb = selectedMappings.value.find(d => d.source_db === dbName)
    if (!targetDb) {
      targetDb = {
        source_db: srcDb.source_db,
        target_db: srcDb.target_db,
        expanded: false,
        tables: [],
        tables_loaded: true
      }
      selectedMappings.value.push(targetDb)
    }

    const existingTables = new Set(targetDb.tables.map(t => t.source_table))
    for (const tbl of tables) {
      if (!existingTables.has(tbl)) {
        const srcTbl = srcDb.tables.find(t => t.source_table === tbl)
        if (srcTbl) {
          targetDb.tables.push({
            source_table: srcTbl.source_table,
            target_table: srcTbl.target_table,
            selected: true,
            columns: [],
            columns_loaded: false
          })
        }
      }
    }
  }
  selectedSourceItems.value = []
}

function removeFromTarget() {
  // 只移除被勾选的表，保留未勾选的
  for (const db of [...selectedMappings.value]) {
    db.tables = db.tables.filter(t => !t.selected)
    // 如果库下没表了，移除此库
    if (db.tables.length === 0) {
      const idx = selectedMappings.value.indexOf(db)
      if (idx >= 0) selectedMappings.value.splice(idx, 1)
    }
  }
}
// 右侧库全选
function isTargetDbAllChecked(db: DatabaseMapping): boolean {
  return db.tables.length > 0 && db.tables.every(t => t.selected)
}

function isTargetDbPartial(db: DatabaseMapping): boolean {
  if (db.tables.length === 0) return false
  const checked = db.tables.filter(t => t.selected).length
  return checked > 0 && checked < db.tables.length
}

function isTargetTableChecked(_db: DatabaseMapping, tbl: TableMapping): boolean {
  return tbl.selected
}

function toggleTargetDb(db: DatabaseMapping) {
  const allChecked = isTargetDbAllChecked(db)
  for (const tbl of db.tables) {
    tbl.selected = !allChecked
  }
}

function toggleTargetTable(_db: DatabaseMapping, tbl: TableMapping) {
  tbl.selected = !tbl.selected
}

function removeTargetDb(db: DatabaseMapping) {
  const idx = selectedMappings.value.indexOf(db)
  if (idx >= 0) selectedMappings.value.splice(idx, 1)
}

function removeTargetTable(db: DatabaseMapping, tbl: TableMapping) {
  const tblIdx = db.tables.indexOf(tbl)
  if (tblIdx >= 0) db.tables.splice(tblIdx, 1)
  // 如果库下没表了，移除此库
  if (db.tables.length === 0) {
    const dbIdx = selectedMappings.value.indexOf(db)
    if (dbIdx >= 0) selectedMappings.value.splice(dbIdx, 1)
  }
}


// 展开/折叠
function toggleExpand(db: DatabaseMapping) {
  db.expanded = !db.expanded
}

// ==================== Lifecycle ====================
function selectedTables(tables: TableMapping[] = []) {
  const chosen = tables.filter(t => t.selected)
  return chosen.length ? chosen : tables
}

onMounted(async () => {
  await loadDatasources()

  if (props.editData) {
    form.value.name = props.editData.name
    form.value.source_id = props.editData.source_id
    form.value.sync_mode = props.editData.sync_mode || 'full'

    // 解析 config（可能是 JSON 字符串或对象）
    let cfg: any = props.editData.config
    if (typeof cfg === 'string') {
      try { cfg = JSON.parse(cfg) } catch { cfg = {} }
    }

    originalConfig = cfg
    // 回填同步配置
    if (cfg?.sync_config) {
      form.value.init_mode = cfg.sync_config.sync_structure_only ? 'structure_only' : cfg.sync_config.table_exists_strategy || 'drop'
      form.value.position = cfg.sync_config.binlog_position_mode || 'position'
      form.value.workers = cfg.runtime?.workers || 0
      form.value.batch = cfg.runtime?.batch_size || 0
      form.value.timeout = cfg.sync_config.table_timeout_minutes || 0
      form.value.error_handling = cfg.sync_config.error_strategy === 'skip' ? 'skip' : 'stop'
    }

    // 回填目标 IDs 和库表映射
    if (cfg?.targets?.length) {
      // 多目标格式
      form.value.target_ids = cfg.targets.map((t: any) => t.target_id)
      activeTarget.value = form.value.target_ids[0] || ''
      for (const t of cfg.targets) {
        perTargetMappings.value[t.target_id] = (t.database_mappings || []).map((db: any) => ({
          source_db: db.source_db,
          target_db: db.target_db || db.source_db,
          expanded: false,
          tables: selectedTables(db.tables).map((tbl: any) => ({
            source_table: tbl.source_table,
            target_table: tbl.target_table || tbl.source_table,
            selected: true,
            columns: tbl.columns || [],
            columns_loaded: false
          })),
          tables_loaded: true
        }))
      }
    } else if (cfg?.database_mappings?.length) {
      // 单目标旧格式
      const tid = props.editData.target_id
      form.value.target_ids = tid ? [tid] : []
      activeTarget.value = tid || ''
      if (tid) {
        perTargetMappings.value[tid] = cfg.database_mappings.map((db: any) => ({
          source_db: db.source_db,
          target_db: db.target_db || db.source_db,
          expanded: false,
          tables: selectedTables(db.tables).map((t: any) => ({
            source_table: t.source_table,
            target_table: t.target_table || t.source_table,
            selected: true,
            columns: t.columns || [],
            columns_loaded: false
          })),
          tables_loaded: true
        }))
      }
    }
  }
})

// ==================== Methods ====================
async function loadDatasources() {
  try {
    const res = await datasourceApi.list()
    if (res.data.code === 200) {
      datasources.value = res.data.data
    }
  } catch (err) {
    console.error('加载数据源失败', err)
  }
}

function selectSource(id: string) {
  if (online.value) return
  form.value.source_id = id
  // 清除已选目标中包含源数据源的
  const idx = form.value.target_ids.indexOf(id)
  if (idx >= 0) {
    form.value.target_ids.splice(idx, 1)
    delete perTargetMappings.value[id]
  }
  if (form.value.target_ids.length > 0) {
    activeTarget.value = form.value.target_ids[0]
  } else {
    activeTarget.value = ''
  }
}

function nextStep() {
  if (!canProceed.value) return
  if (currentStep.value === 0) {
    // 进入 Step 2 前确保有激活目标
    if (!activeTarget.value && form.value.target_ids.length > 0) {
      activeTarget.value = form.value.target_ids[0]
    }
    // 确保每个目标都有映射数组
    for (const tid of form.value.target_ids) {
      if (!perTargetMappings.value[tid]) {
        perTargetMappings.value[tid] = []
      }
    }
    loadDatabaseTables()
  }
  if (currentStep.value < steps.length - 1) {
    currentStep.value++
  }
}

// --- Step 2: Tree ---

async function loadDatabaseTables() {
  if (!form.value.source_id) return
  loadingTree.value = true
  try {
    const res = await datasourceApi.getDatabaseTables(form.value.source_id)
    if (res.data.code === 200 && res.data.data) {
      form.value.config.database_mappings = res.data.data.map(item => ({
        source_db: item.database,
        target_db: item.database,
        expanded: false,
        tables: (item.tables || []).map(t => ({
          source_table: t,
          target_table: t,
          selected: false,
          columns: [],
          columns_loaded: false
        })),
        tables_loaded: true
      }))
    }
  } catch (err) {
    console.error('加载库表失败', err)
  } finally {
    loadingTree.value = false
  }
}

function startEditDb(idx: number) {
  editingDb.value = idx
  nextTick(() => {
    const inputs = document.querySelectorAll<HTMLInputElement>('.tree-edit-input')
    if (inputs.length > 0) inputs[0].focus()
  })
}

function startEditTable(dbIdx: number, tblIdx: number) {
  editingTable.value = `${dbIdx}-${tblIdx}`
  nextTick(() => {
    const inputs = document.querySelectorAll<HTMLInputElement>('.tree-edit-input')
    if (inputs.length > 0) inputs[inputs.length - 1].focus()
  })
}

// --- Batch Modify ---

function openBatchModify(target: 'db' | 'table') {
  batchDialog.value = {
    visible: true,
    target,
    type: 'prefix',
    value: '',
    replaceFrom: ''
  }
}

function applyBatchModify() {
  const { target, type, value, replaceFrom } = batchDialog.value
  if (type !== 'replace' && !value) return
  if (type === 'replace' && !replaceFrom) return

  // 只修改右侧已选的数据（selectedMappings）
  selectedMappings.value.forEach(db => {
    if (target === 'db') {
      db.target_db = applyModification(db.source_db, type, value, replaceFrom)
    } else {
      db.tables.forEach(tbl => {
        tbl.target_table = applyModification(tbl.source_table, type, value, replaceFrom)
      })
    }
  })

  batchDialog.value.visible = false
}

function applyModification(original: string, type: BatchModifyType, value: string, replaceFrom?: string): string {
  switch (type) {
    case 'prefix':
      return value + original
    case 'suffix':
      return original + value
    case 'replace':
      return replaceFrom ? original.split(replaceFrom).join(value) : original
    default:
      return original
  }
}

// --- Field Selector ---

async function openFieldSelector(db: DatabaseMapping, tbl: TableMapping) {
  fieldDialog.value = {
    visible: true,
    dbName: db.source_db,
    tableName: tbl.source_table,
    columns: [],
    targetDb: db,
    targetTable: tbl
  }
  tempColumns.value = [...tbl.columns]

  if (!tbl.column_list?.length) {
    try {
      const res = await datasourceApi.getTableColumns(form.value.source_id, db.source_db, tbl.source_table)
      if (res.data.code === 200 && res.data.data) {
        tbl.column_list = res.data.data
        tbl.columns_loaded = true
        fieldDialog.value.columns = res.data.data
      }
    } catch (err) {
      console.error('加载字段失败', err)
    }
  } else {
    fieldDialog.value.columns = tbl.column_list || []
  }

  if (!tbl.columns.length) selectAllFields()
  // 确保主键字段始终在已选列表中
  const pkNames = fieldDialog.value.columns.filter(c => c.is_primary).map(c => c.name)
  for (const pk of pkNames) {
    if (!tempColumns.value.includes(pk)) tempColumns.value.push(pk)
  }
}

function selectAllFields() {
  tempColumns.value = fieldDialog.value.columns.map(c => c.name)
}

function clearFields() {
  // 主键字段始终保留
  tempColumns.value = fieldDialog.value.columns.filter(c => c.is_primary).map(c => c.name)
}

function applyFields() {
  if (fieldDialog.value.targetTable) {
    const target = fieldDialog.value.targetTable
    if (target.columns.length || tempColumns.value.length !== fieldDialog.value.columns.length) {
      target.columns = [...tempColumns.value]
    }
  }
  fieldDialog.value.visible = false
}

// --- Helpers ---

function getDSName(id: string) {
  const ds = datasources.value.find(d => d.id === id)
  return ds ? ds.name : '未选择'
}

function getDSHost(id: string) {
  const ds = datasources.value.find(d => d.id === id)
  return ds ? `${ds.host}:${ds.port}` : ''
}

function getSyncModeText(mode: string) {
  return mode === 'full' ? '全量同步' : '增量同步'
}

function getInitModeText(mode: string) {
  const map: Record<string, string> = { drop: 'DROP（删表重建）', truncate: 'TRUNCATE（清空数据）', delete: 'DELETE（逐行删除）', append: '追加写入', structure_only: '仅结构（删除重建）' }
  return map[mode] || mode
}

function getErrorHandlingText(mode: string) {
  return mode === 'stop' ? '停止任务' : '跳过错误'
}

// --- Submit ---

function buildPayload(): CreateTaskRequest {
    // 构建多目标配置
    const targets = form.value.target_ids.map(tid => {
      const mappings = perTargetMappings.value[tid] || []
      return {
        target_id: tid,
        database_mappings: mappings.map(db => ({
          source_db: db.source_db,
          target_db: db.target_db,
          expanded: false,
          tables: db.tables.map(t => ({
            source_table: t.source_table,
            target_table: t.target_table,
            selected: true,
            columns: t.columns || [],
            columns_loaded: t.columns_loaded || false
          })),
          tables_loaded: true
        }))
      }
    })

    const payload: CreateTaskRequest = {
      name: form.value.name,
      mode: form.value.sync_mode as any,
      source_id: form.value.source_id,
      target_ids: form.value.target_ids,
      config: {
        targets,
        sync_config: {
          error_strategy: form.value.error_handling,
          table_exists_strategy: form.value.init_mode,
          sync_structure_only: form.value.init_mode === 'structure_only',
          binlog_position_mode: form.value.position,
          table_timeout_minutes: form.value.timeout || 0
        },
        runtime: { workers: form.value.workers || 0, batch_size: form.value.batch || 0 },
      }
    }

    if (props.editData) {
      if (online.value && payload.config && typeof originalConfig === 'object') {
        payload.expected_plan = props.editData.mapping_version
        payload.config.sync_config = originalConfig.sync_config
        payload.config.runtime = originalConfig.runtime
      }
    }
    return payload
}

const checked = ref(false)
const issue = ref('')
let checkId = 0
watch(currentStep, async step => {
  const request = ++checkId
  checked.value = false
  issue.value = ''
  if (step !== 3 || !online.value || !props.editData) return
  try {
    const { data } = await taskApi.online(props.editData.id, buildPayload(), true)
    if (request !== checkId) return
    if (data.code !== 200) issue.value = data.message || '预检查失败'
    else checked.value = true
  } catch (err: any) {
    if (request === checkId) issue.value = err.response?.data?.message || '预检查失败，请返回上一步重试'
  }
})

const changes = computed(() => {
  if (!props.editData || !originalConfig || typeof originalConfig === 'string') return []
  function index(targets: {target_id: string, database_mappings: DatabaseMapping[]}[]) {
    const result = new Map<string, { name: string, dest: string }>()
    for (const target of targets) for (const db of target.database_mappings || []) {
      for (const t of selectedTables(db.tables)) {
        const source = db.source_db + '.' + t.source_table
        result.set(JSON.stringify([target.target_id, source]), {
          name: getDSName(target.target_id) + ' · ' + source,
          dest: (db.target_db || db.source_db) + '.' + (t.target_table || t.source_table) + ' · ' + (t.columns?.join(', ') || '全部字段')
        })
      }
    }
    return result
  }
  const old = index(originalConfig.targets?.length ? originalConfig.targets : [{target_id: props.editData.target_id, database_mappings: originalConfig.database_mappings || []}])
  const next = index(buildPayload().config?.targets || [])
  const rows = []
  for (const key of new Set([...old.keys(), ...next.keys()])) {
    const a = old.get(key), b = next.get(key)
    if (a?.dest === b?.dest) continue
    rows.push({ key, kind: !a ? '新增' : !b ? '移除' : '修改', name: (a || b)!.name, detail: [a?.dest,b?.dest].filter(Boolean).join(' → ') })
  }
  return rows
})

async function handleSubmit() {
  if (!isValid.value || submitting.value) return

  // 验证：至少选择一个表
  if (totalSelectedTableCount.value === 0) {
    toastMessage('请至少选择一个要同步的表！', 'warning')
    return
  }

  submitting.value = true
  try {
    const payload = buildPayload()
    if (props.editData) {
      const res = online.value ? await taskApi.online(props.editData.id, payload) : await taskApi.update(props.editData.id, payload)
      if (res.data.code !== 200) {
        toastMessage(res.data.message || '更新失败', 'error')
        return
      }
    } else {
      const res = await taskApi.create(payload)
      if (res.data.code !== 200) {
        toastMessage(res.data.message || '创建失败', 'error')
        return
      }
    }
    toastMessage(online.value ? '调整已提交，后台进度可在任务配置和监控页查看' : props.editData ? '任务已更新' : '任务已创建', 'success')
    emit('saved')
    emit('close')  // 成功后自动关闭
  } catch (err: any) {
    toastMessage(err.response?.data?.message || '保存失败', 'error')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.changes { max-height: 200px; overflow: auto }
.change { display: flex; gap: 12px; font-size: 13px; line-height: 1.65; padding: 8px 0; border-bottom: 1px solid var(--border-default); overflow-wrap: anywhere }
.change b { flex-shrink: 0; color: var(--violet-500) }
.change b[data-kind="新增"] { color: var(--healthy-green) }
.change b[data-kind="移除"], .conflict { color: var(--critical-red) }
.confirm-section p { font-size: 13px; margin: 10px 0 0 }
.modal-overlay {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0, 0,0,0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.wizard-card {
  width: 960px;
  max-width: 95vw;
  max-height: 90vh;
  background: var(--bg-card);
  border: 1px solid var(--border-default);
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* Header */
.wizard-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  border-bottom: 1px solid var(--border-default);
}
.header-left { display: flex; flex-direction: column; gap: 2px; }
.wizard-title { font-size: 15px; font-weight: 600; color: var(--text-primary); margin: 0; }
.wizard-sub { font-size: 11px; color: var(--text-tertiary); margin: 0; }
.wizard-close { color: var(--text-tertiary); cursor: pointer; font-size: 14px; padding: 4px 8px; }
.wizard-close:hover { color: var(--text-primary); }

/* Stepper */
.stepper {
  display: flex;
  align-items: center;
  padding: 16px 24px;
  border-bottom: 1px solid var(--border-default);
}
.step { display: flex; align-items: center; gap: 8px; flex: 1; }
.step-circle {
  width: 24px; height: 24px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 11px; font-weight: 700;
  background: var(--bg-input); border: 1px solid var(--border-default);
  color: var(--text-tertiary); flex-shrink: 0;
}
.step.active .step-circle { background: var(--violet-500); border-color: var(--violet-500); color: #fff; }
.step.completed .step-circle { background: var(--healthy-green); border-color: var(--healthy-green); color: #fff; }
.step-label { font-size: 12px; color: var(--text-tertiary); white-space: nowrap; }
.step.active .step-label { color: var(--text-primary); font-weight: 500; }
.step-line { flex: 1; height: 1px; background: var(--border-default); margin: 0 8px; }

/* Step Content */
.step-content {
  flex: 1;
  min-height: 380px;
  max-height: calc(90vh - 200px);
  overflow-y: auto;
  padding: 24px;
}
.step-body { display: flex; flex-direction: column; gap: 16px; }

/* Target Tabs (多目标切换) */
.target-tabs {
  display: flex; gap: 4px; flex-wrap: wrap;
  padding: 0 0 8px;
  border-bottom: 1px solid var(--border-default);
}
.target-tab {
  display: flex; align-items: center; gap: 6px;
  padding: 6px 12px;
  border: 1px solid var(--border-default);
  border-radius: 6px;
  cursor: pointer;
  background: var(--bg-input);
  font-size: 12px;
  color: var(--text-secondary);
  transition: all 0.15s;
}
.target-tab:hover { border-color: var(--border-primary); }
.target-tab.active {
  background: var(--info-blue-bg);
  border-color: var(--info-blue);
  color: var(--info-blue);
  font-weight: 500;
}
.target-tab-name { max-width: 100px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.target-tab-count { font-size: 10px; opacity: 0.7; }

/* Transfer Shell (穿梭框) */
.transfer-shell {
  display: grid;
  grid-template-columns: 1fr 110px 1fr;
  gap: 12px;
  min-height: 420px;
}
.transfer-panel {
  display: flex; flex-direction: column;
  background: var(--bg-input);
  border: 1px solid var(--border-default);
  border-radius: 8px;
  overflow: hidden;
}
.transfer-header {
  display: flex; justify-content: space-between; align-items: center;
  padding: 10px 12px;
  background: var(--bg-card);
  border-bottom: 1px solid var(--border-default);
}
.transfer-title { display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; color: var(--text-primary); }
.transfer-icon { font-size: 14px; }
.transfer-counter { font-size: 11px; color: var(--text-tertiary); display: flex; align-items: center; gap: 6px; }
.btn-select-all {
  font-size: 11px; padding: 2px 8px; cursor: pointer;
  background: var(--bg-input); border: 1px solid var(--border-primary);
  border-radius: 3px; color: var(--text-secondary);
  transition: all 0.1s;
}
.btn-select-all:hover { background: var(--violet-bg); color: var(--violet-300); border-color: var(--violet-500); }
.transfer-search { padding: 8px 12px; border-bottom: 1px solid var(--border-default); }
.transfer-search-input {
  width: 100%; padding: 6px 10px;
  background: var(--bg-card); border: 1px solid var(--border-default);
  border-radius: 6px; font-size: 12px; color: var(--text-primary);
  outline: none; transition: all 0.15s;
}
.transfer-search-input:focus { border-color: var(--violet-500); }
.transfer-body {
  flex: 1; overflow-y: auto;
  padding: 8px; max-height: 360px;
}
.transfer-empty {
  text-align: center; padding: 60px 20px;
  font-size: 12px; color: var(--text-tertiary);
}
.transfer-db-group { margin-bottom: 8px; }
.transfer-db-row {
  display: flex; align-items: center; justify-content: space-between;
  padding: 6px 8px; border-radius: 4px;
  background: var(--bg-card);
  margin-bottom: 2px;
}
.transfer-check {
  display: flex; align-items: center; gap: 6px;
  font-size: 12px; font-weight: 500;
  color: var(--text-primary); cursor: pointer; flex: 1;
  user-select: none;
}
.transfer-check input[type="checkbox"] {
  margin: 0; cursor: pointer;
  width: 14px; height: 14px;
  accent-color: var(--violet-500, #7c3aed);
}
.transfer-tbl-row input[type="checkbox"] {
  margin: 0; cursor: pointer;
  width: 13px; height: 13px;
  accent-color: var(--violet-500, #7c3aed);
}
.transfer-tbl-row { padding-left: 22px; }
.transfer-check input { margin: 0; cursor: pointer; }
.transfer-db-name { font-weight: 500; display: inline-flex; align-items: center; gap: 4px; }
.icon-db { width: 14px; height: 14px; color: var(--text-secondary); flex-shrink: 0; }
.icon-tbl { width: 13px; height: 13px; color: var(--info-blue, #42a5f5); flex-shrink: 0; margin-right: 4px; }
.transfer-orig-hint { font-size: 11px; color: var(--text-tertiary); font-weight: 400; margin-left: 2px; }
.transfer-db-count { font-size: 11px; color: var(--text-tertiary); margin-left: auto; }
.transfer-row-remove {
  border: none; background: transparent; color: var(--text-tertiary);
  cursor: pointer; padding: 2px 6px; font-size: 13px; border-radius: 3px;
  transition: all 0.1s;
}
.transfer-row-remove:hover { color: #e53935; background: rgba(229,57,53,0.1); }
.transfer-tbl-list {
  padding-left: 24px; display: flex; flex-direction: column; gap: 2px;
}
.transfer-tbl-row {
  display: flex; align-items: center; gap: 6px;
  padding: 4px 8px; font-size: 12px;
  color: var(--text-secondary); cursor: pointer; border-radius: 3px;
  transition: all 0.1s;
}
.transfer-tbl-row:hover { background: var(--bg-input); }
.transfer-tbl-row input { margin: 0; cursor: pointer; }
.transfer-tbl-name { flex: 1; }
.transfer-tbl-tag {
  font-size: 9px; padding: 1px 6px;
  background: var(--violet-bg); color: var(--violet-500);
  border-radius: 8px; font-weight: 500;
}
.transfer-tbl-row-selected {
  background: rgba(124, 58, 237, 0.08);
}
.transfer-tbl-row-selected .transfer-tbl-name {
  color: var(--violet-500, #7c3aed);
  font-weight: 500;
}
.transfer-db-row-partial {
  background: rgba(124, 58, 237, 0.05);
  border-left: 2px solid var(--violet-500, #7c3aed);
}
.transfer-tbl-row-target .transfer-row-remove { font-size: 16px; line-height: 1; }

/* Middle actions */
.transfer-actions {
  display: flex; flex-direction: column; gap: 8px; align-items: center; justify-content: center;
}
.transfer-btn {
  display: flex; align-items: center; gap: 6px;
  padding: 8px 12px;
  background: var(--violet-500); color: #fff;
  border: none; border-radius: 6px;
  font-size: 12px; font-weight: 500;
  cursor: pointer; transition: all 0.15s;
  min-width: 80px; justify-content: center;
}
.transfer-btn:hover:not(:disabled) { background: var(--violet-600); transform: translateY(-1px); }
.transfer-btn:disabled { background: var(--bg-input); color: var(--text-tertiary); cursor: not-allowed; }
.transfer-btn-remove { background: var(--bg-card); color: var(--text-secondary); border: 1px solid var(--border-default); }
.transfer-btn-remove:hover:not(:disabled) { background: #e53935; color: #fff; border-color: #e53935; }
.transfer-btn-icon { font-size: 11px; }
.transfer-btn-count {
  background: rgba(255,255,255,0.25);
  border-radius: 8px; padding: 0 6px; font-size: 10px; font-weight: 700;
}
.transfer-btn-remove .transfer-btn-count { background: var(--violet-500); color: #fff; }

/* Warning Banner */
.warning-banner {
  padding: 12px 16px;
  border-radius: 8px;
  background: rgba(255, 179, 0, 0.1);
  border: 1px solid rgba(255, 179, 0, 0.3);
  color: #b8860b;
  font-size: 13px;
  font-weight: 500;
}

/* Task Name */
.task-name-field { display: flex; flex-direction: column; gap: 6px; }
.field-label { font-size: 12px; font-weight: 500; color: var(--text-tertiary); }
.required { color: var(--critical-red); }
.field-input {
  width: 100%; height: 36px; padding: 0 12px;
  background: var(--bg-input); border: 1px solid var(--border-default);
  border-radius: 6px; color: var(--text-primary); font-size: 13px;
  outline: none; box-sizing: border-box;
}
.field-input:focus { border-color: var(--violet-500); }

/* Step 1: Datasource Layout */
.ds-layout { display: flex; gap: 16px; align-items: stretch; }
.ds-panel {
  flex: 1; display: flex; flex-direction: column; gap: 8px;
  background: var(--bg-primary); border: 1px solid var(--border-default);
  border-radius: 8px; padding: 12px;
}
.ds-panel-header { display: flex; flex-direction: column; gap: 2px; padding-bottom: 8px; border-bottom: 1px solid var(--border-subtle); }
.ds-panel-title { font-size: 13px; font-weight: 600; color: var(--violet-300); }
.ds-panel-desc { font-size: 10px; color: var(--text-tertiary); }
.ds-list { display: flex; flex-direction: column; gap: 6px; max-height: 280px; overflow-y: auto; }
.ds-card {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 12px; background: var(--bg-input);
  border: 1px solid var(--border-default); border-radius: 6px;
  cursor: pointer; transition: all 0.15s;
}
.ds-card:hover { background: rgba(255,255,255,0.03); border-color: var(--text-disabled); }
.ds-card.selected { background: var(--violet-bg); border-color: var(--violet-500); }
.ds-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--text-disabled); flex-shrink: 0; }
.ds-dot.healthy { background: var(--healthy-green); }
.ds-info { display: flex; flex-direction: column; gap: 2px; flex: 1; }
.ds-name { font-size: 13px; font-weight: 500; color: var(--text-primary); }
.ds-host { font-size: 10px; color: var(--text-tertiary); }
.ds-check { color: var(--violet-400); font-size: 14px; font-weight: 700; }
.ds-empty { padding: 24px; text-align: center; color: var(--text-tertiary); font-size: 12px; }
.ds-arrow { display: flex; align-items: center; color: var(--text-tertiary); font-size: 20px; padding: 0 4px; }

/* Step 2: Tree */
.tree-toolbar {
  display: flex; align-items: center; justify-content: space-between;
  padding: 10px 12px; background: var(--bg-primary);
  border: 1px solid var(--border-default); border-radius: 6px;
}
.tree-stats { font-size: 12px; color: var(--text-secondary); }
.tree-stats strong { color: var(--violet-300); }
.tree-actions { display: flex; gap: 8px; }
.btn-batch {
  padding: 5px 12px; background: var(--bg-input);
  border: 1px solid var(--border-default); border-radius: 4px;
  color: var(--text-secondary); font-size: 11px; cursor: pointer;
  transition: all 0.15s;
}
.btn-batch:hover { background: var(--violet-bg); border-color: var(--violet-500); color: var(--violet-300); }
.btn-batch.sm { padding: 3px 8px; font-size: 10px; }

.tree-header {
  display: flex; align-items: center;
  padding: 8px 12px; background: var(--bg-secondary);
  border: 1px solid var(--border-default); border-bottom: none;
  border-radius: 6px 6px 0 0;
  font-size: 11px; font-weight: 600; color: var(--text-tertiary);
}
.tree-body {
  border: 1px solid var(--border-default); border-radius: 0 0 6px 6px;
  max-height: 340px; overflow-y: auto; background: var(--bg-primary);
}
.tree-loading, .tree-empty { padding: 32px; text-align: center; color: var(--text-tertiary); font-size: 12px; }
.tree-loading-sub, .tree-empty-sub { padding: 12px 12px 12px 56px; color: var(--text-tertiary); font-size: 11px; }

.tree-col-check { width: 60px; display: flex; align-items: center; gap: 6px; padding-left: 8px; }
.tree-col-source { flex: 1; display: flex; align-items: center; gap: 6px; }
.tree-col-arrow { width: 30px; text-align: center; color: var(--text-tertiary); }
.tree-col-target { flex: 1; display: flex; align-items: center; gap: 6px; }
.tree-col-actions { width: 80px; display: flex; align-items: center; gap: 6px; }

.tree-row {
  display: flex; align-items: center;
  padding: 8px 0; border-bottom: 1px solid var(--border-subtle);
  transition: background 0.1s;
}
.tree-row:hover { background: rgba(255,255,255,0.02); }
.tree-row-db { font-weight: 500; }
.tree-row-table { padding-left: 20px; }

.tree-expand { cursor: pointer; font-size: 10px; color: var(--text-tertiary); width: 14px; text-align: center; }
.tree-expand:hover { color: var(--text-primary); }
.tree-text { font-size: 12px; color: var(--text-primary); }
.tree-text.modified { color: var(--violet-300); }
.orig-name { font-size: 10px; color: var(--text-tertiary); font-style: italic; }
.db-icon, .table-icon { font-size: 12px; }
.mono { font-family: var(--font-mono); }

.tree-edit-wrap { display: flex; align-items: center; }
.tree-edit-input {
  width: 140px; height: 26px; padding: 0 8px;
  background: var(--bg-input); border: 1px solid var(--violet-500);
  border-radius: 4px; color: var(--text-primary); font-size: 12px;
  font-family: var(--font-mono); outline: none;
}

.action-icon {
  cursor: pointer; font-size: 13px; color: var(--text-tertiary);
  padding: 2px 4px; border-radius: 3px; transition: all 0.1s;
  border: none; background: none; line-height: 1;
}
.action-icon:hover { color: var(--text-primary); background: var(--bg-input); }
.action-icon-danger:hover { color: #e53935; background: rgba(229,57,53,0.1); }
.action-icon:hover { color: var(--violet-300); background: var(--violet-bg); }
.icon-edit { width: 13px; height: 13px; vertical-align: middle; }
.db-name-edit-input {
  width: 120px; height: 20px; padding: 0 6px;
  background: var(--bg-input); border: 1px solid var(--violet-500);
  border-radius: 3px; color: var(--text-primary); font-size: 12px;
  font-family: var(--font-mono); outline: none;
}
.field-badge {
  font-size: 9px; padding: 1px 5px; background: var(--info-blue-bg);
  color: var(--info-blue); border-radius: 3px; font-weight: 600;
}

/* Step 3: Config */
.config-section { display: flex; flex-direction: column; gap: 8px; }
.config-section-title { font-size: 12px; font-weight: 600; color: var(--text-secondary); }
.sync-tuning { display:flex; flex-wrap:wrap; gap:12px; font-size:13px; }
.sync-tuning input, .sync-tuning select { width:82px; padding:5px; color:inherit; background:transparent; border:1px solid #8793a5; border-radius:4px; }
.config-options { display: flex; gap: 10px; }
.config-option {
  flex: 1; padding: 14px; background: var(--bg-input);
  border: 1px solid var(--border-default); border-radius: 6px;
  cursor: pointer; transition: all 0.15s;
  display: flex; flex-direction: column; gap: 4px;
}
.config-option:hover { background: rgba(255,255,255,0.03); }
.config-option.active { background: var(--violet-bg); border-color: var(--violet-500); }
.config-option-name { font-size: 13px; font-weight: 600; color: var(--text-primary); }
.config-option.active .config-option-name { color: var(--violet-300); }
.config-option-desc { font-size: 10px; color: var(--text-tertiary); }

/* Step 4: Confirm */
.confirm-section {
  display: flex; flex-direction: column; gap: 10px;
  padding: 16px; background: var(--bg-primary);
  border: 1px solid var(--border-default); border-radius: 8px;
}
.confirm-title { font-size: 13px; font-weight: 600; color: var(--text-primary); margin: 0; }
.confirm-ds-layout { display: flex; align-items: center; gap: 16px; }
.confirm-ds-card {
  flex: 1; display: flex; flex-direction: column; gap: 4px;
  padding: 12px; background: var(--bg-input);
  border: 1px solid var(--border-default); border-radius: 6px;
}
.confirm-ds-label { font-size: 10px; color: var(--text-tertiary); }
.confirm-ds-name { font-size: 14px; font-weight: 600; color: var(--violet-300); }
.confirm-ds-host { font-size: 10px; color: var(--text-tertiary); }
.confirm-ds-arrow { font-size: 20px; color: var(--text-tertiary); }

.confirm-stats { display: flex; gap: 16px; }
.confirm-stat {
  display: flex; align-items: baseline; gap: 6px;
  padding: 10px 16px; background: var(--bg-input);
  border: 1px solid var(--border-default); border-radius: 6px;
}
.confirm-stat.clickable { cursor: pointer; transition: all 0.15s; }
.confirm-stat.clickable:hover { border-color: var(--violet-500); }
.stat-number { font-size: 22px; font-weight: 700; color: var(--violet-300); }
.stat-label { font-size: 12px; color: var(--text-tertiary); }
.stat-toggle { font-size: 10px; color: var(--info-blue); margin-left: 8px; }

.confirm-details {
  display: flex; flex-direction: column; gap: 10px;
  padding: 12px; background: var(--bg-input); border-radius: 6px;
}
.detail-db { display: flex; flex-direction: column; gap: 6px; }
.detail-db-header { display: flex; align-items: center; gap: 8px; }
.detail-db-name { font-size: 12px; font-weight: 600; color: var(--text-primary); }
.detail-badge {
  font-size: 9px; padding: 1px 5px; background: var(--violet-bg);
  color: var(--violet-300); border-radius: 3px;
}
.detail-badge.sm { font-size: 8px; padding: 0 4px; }
.detail-tables { display: flex; flex-wrap: wrap; gap: 6px; padding-left: 16px; }
.detail-table {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 3px 8px; background: var(--bg-card);
  border: 1px solid var(--border-subtle); border-radius: 4px;
  font-size: 11px; color: var(--text-secondary);
}
.detail-field-count { font-size: 9px; color: var(--info-blue); }

.confirm-config-list { display: flex; flex-direction: column; gap: 0; }
.confirm-config-row {
  display: flex; justify-content: space-between; align-items: center;
  padding: 8px 0; border-bottom: 1px solid var(--border-subtle);
}
.confirm-config-row:last-child { border-bottom: none; }
.confirm-config-label { font-size: 12px; color: var(--text-tertiary); }
.confirm-config-value { font-size: 12px; color: var(--text-primary); font-weight: 500; }

/* Footer */
.wizard-footer {
  display: flex; align-items: center; justify-content: space-between;
  padding: 12px 24px; border-top: 1px solid var(--border-default);
  background: var(--bg-secondary);
}
.footer-right { display: flex; gap: 8px; }
.btn-back {
  padding: 7px 14px; background: none; border: none;
  color: var(--text-tertiary); font-size: 12px; cursor: pointer;
}
.btn-back:hover { color: var(--text-primary); }
.btn-cancel {
  padding: 7px 16px; background: var(--bg-card);
  border: 1px solid var(--border-default); border-radius: 6px;
  color: var(--text-tertiary); font-size: 12px; font-weight: 500; cursor: pointer;
}
.btn-cancel:hover { background: var(--bg-input); }
.btn-next {
  padding: 7px 16px; background: var(--violet-500); border: none;
  border-radius: 6px; color: #fff; font-size: 12px; font-weight: 500; cursor: pointer;
}
.btn-next:hover { background: var(--violet-400); }
.btn-next:disabled { opacity: 0.4; cursor: not-allowed; }
.btn-start {
  padding: 7px 18px; background: var(--healthy-green); border: none;
  border-radius: 6px; color: #fff; font-size: 12px; font-weight: 600; cursor: pointer;
}
.btn-start:hover { filter: brightness(1.15); }
.btn-start:disabled { opacity: 0.4; cursor: not-allowed; }

/* Sub Dialogs (batch + field) */
.sub-overlay {
  position: absolute; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.4); display: flex;
  align-items: center; justify-content: center; z-index: 10;
}
.sub-dialog {
  width: 420px; background: var(--bg-card);
  border: 1px solid var(--border-default); border-radius: 10px;
  padding: 20px; display: flex; flex-direction: column; gap: 14px;
}
.sub-dialog-title { font-size: 14px; font-weight: 600; color: var(--text-primary); margin: 0; }
.sub-dialog-desc { font-size: 11px; color: var(--text-tertiary); margin: 0; }
.sub-dialog-actions { display: flex; justify-content: flex-end; gap: 8px; }

/* Batch Dialog */
.batch-options { display: flex; gap: 16px; }
.batch-radio {
  display: flex; align-items: center; gap: 6px;
  font-size: 12px; color: var(--text-secondary); cursor: pointer;
}
.batch-radio input { accent-color: var(--violet-500); }
.batch-inputs { display: flex; flex-direction: column; gap: 8px; }
.batch-input-row { display: flex; align-items: center; gap: 8px; }
.batch-input {
  flex: 1; height: 32px; padding: 0 10px;
  background: var(--bg-input); border: 1px solid var(--border-default);
  border-radius: 4px; color: var(--text-primary); font-size: 12px;
  font-family: var(--font-mono); outline: none;
}
.batch-input:focus { border-color: var(--violet-500); }
.batch-arrow { color: var(--text-tertiary); font-size: 14px; }

/* Field Dialog */
.field-dialog { width: 480px; }
.field-toolbar { display: flex; align-items: center; gap: 8px; }
.field-count-text { font-size: 11px; color: var(--text-tertiary); margin-left: auto; }
.field-list {
  display: flex; flex-direction: column; gap: 4px;
  max-height: 280px; overflow-y: auto;
  padding: 8px; background: var(--bg-primary); border-radius: 6px;
}
.field-item {
  display: flex; align-items: center; gap: 8px;
  padding: 6px 8px; border-radius: 4px; cursor: pointer;
  transition: background 0.1s;
}
.field-item:hover { background: rgba(255,255,255,0.03); }
.field-item-pk { opacity: 0.6; }
.field-item-pk:hover { background: transparent; }
.field-item-pk input { cursor: not-allowed; }
.field-item input { accent-color: var(--violet-500); }
.field-name { font-size: 12px; color: var(--text-primary); flex: 1; }
.field-type { font-size: 10px; color: var(--text-tertiary); }
.field-pk {
  font-size: 9px; padding: 1px 4px; background: var(--warning-yellow-bg);
  color: var(--warning-yellow); border-radius: 3px; font-weight: 600;
}

/* Expand transition */
.expand-enter-active, .expand-leave-active { transition: all 0.2s ease; max-height: 500px; overflow: hidden; }
.expand-enter-from, .expand-leave-to { opacity: 0; max-height: 0; }
.wildcard-hint { color: var(--healthy-green); font-weight: 500; cursor: default; }
.wildcard-hint:hover { background: transparent; }
</style>
