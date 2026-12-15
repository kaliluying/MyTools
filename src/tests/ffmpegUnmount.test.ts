import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { NMessageProvider } from 'naive-ui'
import FFmpegTool from '@/components/FFmpegTool.vue'

const { mockState, setLoadMode } = vi.hoisted(() => {
  const state = {
    createdCount: 0,
    offCalls: 0,
    terminateCalls: 0,
    loadCalls: 0,
    pendingLoadReject: null as ((reason?: unknown) => void) | null,
    loadMode: 'resolve' as 'resolve' | 'pending',
  }
  return {
    mockState: state,
    setLoadMode: (mode: 'resolve' | 'pending') => {
      state.loadMode = mode
    },
  }
})

vi.mock('@ffmpeg/core?url', () => ({ default: 'blob:core-url' }))
vi.mock('@ffmpeg/core/wasm?url', () => ({ default: 'blob:wasm-url' }))
vi.mock('@ffmpeg/util', () => ({
  fetchFile: vi.fn(async () => new Uint8Array()),
  toBlobURL: vi.fn(async (url: string) => url),
}))

vi.mock('@ffmpeg/ffmpeg', () => {
  class MockFFmpeg {
    #progressEventCallbacks: Array<(payload: { progress: number }) => void> = []
    #logEventCallbacks: Array<(payload: { message: string }) => void> = []

    constructor() {
      mockState.createdCount += 1
    }

    on(event: 'progress' | 'log', callback: (payload: never) => void) {
      if (event === 'progress') {
        this.#progressEventCallbacks.push(callback as (payload: { progress: number }) => void)
      } else {
        this.#logEventCallbacks.push(callback as (payload: { message: string }) => void)
      }
    }

    off(event: 'progress' | 'log', callback: (payload: never) => void) {
      mockState.offCalls += 1
      if (event === 'progress') {
        this.#progressEventCallbacks = this.#progressEventCallbacks.filter((cb) => cb !== callback)
      } else {
        this.#logEventCallbacks = this.#logEventCallbacks.filter((cb) => cb !== callback)
      }
    }

    async load() {
      mockState.loadCalls += 1
      if (mockState.loadMode === 'pending') {
        return new Promise<boolean>((_, reject) => {
          mockState.pendingLoadReject = reject
        })
      }
      return true
    }

    terminate() {
      mockState.terminateCalls += 1
    }
  }

  return { FFmpeg: MockFFmpeg }
})

const flushAsync = async () => {
  await Promise.resolve()
  await nextTick()
  await Promise.resolve()
  await nextTick()
}

const mountFFmpegTool = async () => {
  const container = document.createElement('div')
  document.body.appendChild(container)

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:pathMatch(.*)*', component: { render: () => null } }],
  })
  await router.push('/tool/ffmpeg')
  await router.isReady()

  const Root = defineComponent({
    render() {
      return h(NMessageProvider, null, {
        default: () => h(FFmpegTool),
      })
    },
  })

  const app = createApp(Root)
  app.use(router)
  app.mount(container)

  await flushAsync()

  return {
    unmount: () => {
      app.unmount()
      container.remove()
    },
  }
}

describe('FFmpegTool lifecycle and private fields safety', () => {
  beforeEach(() => {
    mockState.createdCount = 0
    mockState.offCalls = 0
    mockState.terminateCalls = 0
    mockState.loadCalls = 0
    mockState.pendingLoadReject = null
    setLoadMode('resolve')
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('unmounts cleanly after FFmpeg load without breaking private class fields via Proxy', async () => {
    const mounted = await mountFFmpegTool()
    expect(mockState.createdCount).toBe(1)
    expect(mockState.loadCalls).toBe(1)

    expect(() => mounted.unmount()).not.toThrow()
    expect(mockState.offCalls).toBe(2)
    expect(mockState.terminateCalls).toBe(1)
  })

  it('aborts fallback retries and unmounts cleanly if user navigates away mid-load', async () => {
    setLoadMode('pending')
    const mounted = await mountFFmpegTool()
    expect(mockState.loadCalls).toBe(1)

    expect(() => mounted.unmount()).not.toThrow()
    expect(mockState.offCalls).toBe(2)
    expect(mockState.terminateCalls).toBe(1)

    mockState.pendingLoadReject?.(new Error('aborted on unmount'))
    await flushAsync()

    // 不应继续回退尝试 CDN 源
    expect(mockState.loadCalls).toBe(1)
  })
})
