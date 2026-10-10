<template>
  <div class="modal-overlay" @click.self="$emit('close')">
    <div class="modal-card">
      <!-- Header -->
      <div class="modal-header">
        <h3 class="modal-title">{{ editData ? '编辑凭据' : '新建凭据' }}</h3>
        <span class="modal-close" @click="$emit('close')">✕</span>
      </div>

      <!-- Form -->
      <div class="modal-body">
        <!-- Name -->
        <div class="form-field">
          <label class="field-label">凭据名称 <span class="required">*</span></label>
          <input
            v-model="form.name"
            class="field-input"
            placeholder="生产 MySQL 账号"
          />
        </div>

        <!-- Type -->
        <div class="form-field">
          <label class="field-label">数据库类型 <span class="required">*</span></label>
          <select v-model="form.type" class="field-input">
            <option value="mysql">MySQL</option>
            <option value="mysql8">MySQL 8.0</option>
          </select>
        </div>

        <!-- Username -->
        <div class="form-field">
          <label class="field-label">用户名 <span class="required">*</span></label>
          <input
            v-model="form.username"
            class="field-input"
            placeholder="sync_user"
          />
        </div>

        <!-- Password -->
        <div class="form-field">
          <label class="field-label">密码 <span class="required">*</span></label>
          <div class="password-input-wrap">
            <input
              v-model="form.password"
              class="field-input"
              :type="showPassword ? 'text' : 'password'"
              placeholder="密码"
            />
            <span class="password-toggle" @click="showPassword = !showPassword">
              {{ showPassword ? '隐藏' : '显示' }}
            </span>
          </div>
        </div>

        <!-- Permissions -->
        <div class="form-field">
          <label class="field-label">权限范围</label>
          <div class="permissions-row">
            <button
              v-for="perm in permissionsOptions"
              :key="perm.value"
              class="perm-btn"
              :class="{ active: form.permissions === perm.value }"
              @click="form.permissions = perm.value"
            >
              {{ perm.label }}
            </button>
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
          {{ submitting ? '保存中...' : (editData ? '更新' : '保存凭据') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { credentialApi } from '@/api/credential'
import type { Credential } from '@/types'
import { toastMessage } from '@/utils/dialog'

const props = defineProps<{
  editData?: Credential | null
}>()

const emit = defineEmits<{
  close: []
  saved: []
}>()

const form = ref({
  name: '',
  type: 'mysql',
  username: '',
  password: '',
  permissions: 'read'
})

const showPassword = ref(false)
const submitting = ref(false)

const permissionsOptions = [
  { label: '只读 (SELECT)', value: 'read' },
  { label: '读写 (SELECT, INSERT, UPDATE)', value: 'read_write' },
  { label: '完全权限', value: 'full' }
]

const isValid = computed(() =>
  form.value.name && form.value.username && form.value.password
)

onMounted(() => {
  if (props.editData) {
    form.value = {
      name: props.editData.name,
      type: props.editData.type,
      username: props.editData.username,
      password: '',  // Don't populate password for security
      permissions: props.editData.permissions || 'read'
    }
  }
})

async function handleSubmit() {
  if (!isValid.value || submitting.value) return

  submitting.value = true

  try {
    if (props.editData) {
      await credentialApi.update(props.editData.id, form.value)
    } else {
      await credentialApi.create(form.value)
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
  gap: 18px;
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

/* 修复浏览器自动填充样式覆盖 */
.field-input:-webkit-autofill,
.field-input:-webkit-autofill:hover,
.field-input:-webkit-autofill:focus,
.field-input:-webkit-autofill:active {
  -webkit-text-fill-color: var(--text-primary) !important;
  -webkit-box-shadow: 0 0 0 1000px var(--bg-input) inset !important;
  box-shadow: 0 0 0 1000px var(--bg-input) inset !important;
  caret-color: var(--text-primary);
  transition: background-color 5000s ease-in-out 0s;
}

select.field-input {
  cursor: pointer;
  appearance: none;
  background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2371717A' stroke-width='2'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e");
  background-repeat: no-repeat;
  background-position: right 10px center;
  background-size: 16px;
  padding-right: 32px;
}

/* Password */
.password-input-wrap {
  position: relative;
}

.password-input-wrap .field-input {
  padding-right: 50px;
}

.password-toggle {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 11px;
  color: var(--info-blue);
  cursor: pointer;
  font-weight: 500;
}

.password-toggle:hover { color: var(--info-blue); filter: brightness(1.2); }

/* Permissions */
.permissions-row {
  display: flex;
  gap: 8px;
}

.perm-btn {
  flex: 1;
  padding: 8px 12px;
  background: var(--bg-input);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  color: var(--text-tertiary);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;
}

.perm-btn:hover {
  background: var(--bg-card-hover);
  color: var(--text-secondary);
}

.perm-btn.active {
  background: var(--violet-500-bg);
  border-color: var(--violet-500);
  color: var(--violet-500);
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
