import type { MessageApi } from 'naive-ui'

/**
 * 复制文本到剪贴板并给出统一的消息反馈
 */
export async function copyTextWithFeedback(
  text: string,
  message: MessageApi,
  successText = '已复制到剪贴板',
  errorText = '复制失败，请重试'
): Promise<boolean> {
  if (!text) return false

  try {
    await navigator.clipboard.writeText(text)
    message.success(successText)
    return true
  } catch (error) {
    console.error('复制失败:', error)
    message.error(errorText)
    return false
  }
}
