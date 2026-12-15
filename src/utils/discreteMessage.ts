import { createDiscreteApi, darkTheme } from 'naive-ui'
import type { MessageApi } from 'naive-ui'

let cachedMessage: MessageApi | null = null

export function getDiscreteMessage(): MessageApi {
  if (!cachedMessage) {
    const { message } = createDiscreteApi(['message'], {
      configProviderProps: { theme: darkTheme },
    })
    cachedMessage = message
  }
  return cachedMessage
}
