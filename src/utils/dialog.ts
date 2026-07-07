import { ElMessageBox, ElMessage } from 'element-plus'
import type { MessageBoxState } from 'element-plus'

/**
 * 统一的确认对话框，替代原生 confirm
 */
export async function confirmDialog(
  message: string,
  title = '提示',
  options?: {
    confirmText?: string
    cancelText?: string
    type?: 'warning' | 'info' | 'error'
  }
): Promise<boolean> {
  try {
    await ElMessageBox.confirm(message, title, {
      confirmButtonText: options?.confirmText || '确定',
      cancelButtonText: options?.cancelText || '取消',
      type: options?.type || 'warning',
    })
    return true
  } catch {
    return false
  }
}

/**
 * 统一的提示消息，替代原生 alert
 */
export function toastMessage(message: string, type: 'success' | 'warning' | 'error' | 'info' = 'info') {
  ElMessage({
    message,
    type,
    duration: 3000,
    showClose: true,
  })
}
