<template>
  <div class="modal-overlay" @click.self="$emit('close')">
    <div class="modal-card">
      <!-- Header -->
      <div class="modal-header">
        <h3 class="modal-title">{{ editData ? '编辑数据源' : '新建数据源' }}</h3>
        <span class="modal-close" @click="$emit('close')">✕</span>
      </div>

      <!-- Form -->
      <div class="modal-body">
        <!-- Name -->
        <div class="form-field">
          <label class="field-label">名称 <span class="required">*</span></label>
          <input
            v-model="form.name"
            class="field-input"
            placeholder="生产 MySQL 主库"
          />
        </div>

        <!-- Host & Port -->
        <div class="form-field">
          <label class="field-label">连接地址 <span class="required">*</span></label>
          <div class="host-port-row">
            <input
              v-model="form.host"
              class="field-input"
              placeholder="10.0.0.21"
              style="flex: 1"
            />
            <input
              v-model.number="form.port"
              class="field-input"
              placeholder="3306"
              style="width: 80px"
              type="number"
            />
          </div>
        </div>

        <!-- Username & Password -->
        <div class="form-field">
          <label class="field-label">认证信息 <span class="required">*</span></label>
          <input
            v-model="form.username"
            class="field-input"
            placeholder="用户名"
            style="margin-bottom: 8px"
          />
          <input
            v-model="form.password"
            class="field-input"
            placeholder="密码"
            type="password"
          />
        </div>

        <!-- Type -->
        <div class="form-field">
          <label class="field-label">数据库类型</label>
          <select v-model="form.type" class="field-input">
            <option value="mysql">MySQL</option>
            <option value="mysql8">MySQL 8.0</option>
          </select>
        </div>

        <!-- Test Connection -->
        <div class="test-connection" v-if="form.host && form.username">
          <button
            class="btn-test"
            @click="testConnection"
            :disabled="testing"
          >
            {{ testing ? '测试中...' : '测试连接' }}
          </button>

          <div v-if="testResult" class="test-result" :class="{ success: testResult.success }">
            <span class="test-dot"></span>
            <span>{{ testResult.message }}</span>
          </div>
        </div>
      </div>

      <!-- Footer -->
      <div class="modal-footer">
        <button class="btn-cancel" @click="$emit('close')">取消</button>
        <button
          class="btn-submit"
          @click="handleSubmit"
          :disabled="!isValid || submitting"
        >
          {{ submitting ? '保存中...' : (editData ? '更新' : '保存数据源') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { datasourceApi } from '@/api/datasource'
import type { DataSource, TestConnectionRequest } from '@/types'
import { toastMessage } from '@/utils/dialog'

const props = defineProps<{
  editData?: DataSource | null
}>()

const emit = defineEmits<{
  close: []
  saved: []
}>()

const form = ref({
  name: '',
  host: '',
  port: 3306,
  username: '',
  password: '',
  type: 'mysql'
})

const testing = ref(false)
const testResult = ref<{ success: boolean; message: string } | null>(null)
const submitting = ref(false)

const isValid = computed(() =>
  form.value.name && form.value.host && form.value.username && form.value.password
)

onMounted(() => {
  if (props.editData) {
    form.value = {
      name: props.editData.name,
      host: props.editData.host,
      port: props.editData.port,
      username: props.editData.username,
      password: '',  // Don't populate password for security
      type: props.editData.type
    }
  }
})

async function testConnection() {
  testing.value = true
  testResult.value = null

  try {
    const res = await datasourceApi.testConnection({
      host: form.value.host,
      port: form.value.port,
      username: form.value.username,
      password: form.value.password
    })

    testResult.value = {
      success: true,
      message: res.data.data.message
    }
  } catch (err: any) {
    testResult.value = {
      success: false,
      message: err.response?.data?.message || '测试连接失败'
    }
  } finally {
    testing.value = false
  }
}

async function handleSubmit() {
  if (!isValid.value || submitting.value) return

  submitting.value = true

  try {
    if (props.editData) {
      await datasourceApi.update(props.editData.id, form.value)
    } else {
      await datasourceApi.create(form.value)
    }

    emit('saved')
  } catch (err: any) {
    toastMessage(err.response?.data?.message || '保存失败', 'error')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-card {
  width: 560px;
  background: var(--bg-card);
  border: 1px solid var(--border-default);
  border-radius: 12px;
  padding: 28px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.modal-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
  margin: 0;
}

.modal-close {
  color: var(--text-tertiary);
  cursor: pointer;
  font-size: 14px;
}

.modal-close:hover { color: var(--text-primary); }

.modal-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-tertiary);
}

.required { color: var(--critical-red); }

.field-input {
  width: 100%;
  height: 36px;
  padding: 0 12px;
  background: var(--bg-input);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  color: var(--text-primary);
  font-size: 13px;
  outline: none;
  box-sizing: border-box;
}

.field-input:focus {
  border-color: var(--violet-500);
}

.field-input::placeholder { color: var(--text-disabled); }

select.field-input {
  cursor: pointer;
  appearance: none;
  background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2371717A' stroke-width='2'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e");
  background-repeat: no-repeat;
  background-position: right 10px center;
  background-size: 16px;
  padding-right: 32px;
}

.host-port-row {
  display: flex;
  gap: 8px;
}

/* Test Connection */
.test-connection {
  display: flex;
  align-items: center;
  gap: 12px;
}

.btn-test {
  padding: 6px 16px;
  background: var(--bg-card);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  color: var(--text-secondary);
  font-size: 12px;
  cursor: pointer;
}

.btn-test:hover { background: var(--bg-card-hover); }
.btn-test:disabled { opacity: 0.5; cursor: not-allowed; }

.test-result {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: var(--critical-red-bg);
  border: 1px solid rgba(255, 82, 82, 0.3);
  border-radius: 6px;
  font-size: 12px;
  color: var(--critical-red);
}

.test-result.success {
  background: var(--healthy-green-bg);
  border-color: rgba(76, 175, 80, 0.3);
  color: var(--healthy-green);
}

.test-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--critical-red);
}

.test-result.success .test-dot {
  background: var(--healthy-green);
}

/* Footer */
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 8px;
}

.btn-cancel {
  padding: 6px 16px;
  background: var(--bg-card);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  color: var(--text-tertiary);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}

.btn-cancel:hover { background: var(--bg-card-hover); }

.btn-submit {
  padding: 6px 16px;
  background: var(--violet-500);
  border: none;
  border-radius: 6px;
  color: #fff;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}

.btn-submit:hover { background: var(--violet-600); }
.btn-submit:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
