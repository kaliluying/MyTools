/// <reference types="vite/client" />

// animejs v4 自带类型定义，无需手动声明

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<object, object, unknown>
  export default component
}

declare module '@ffmpeg/core?url' {
  const src: string
  export default src
}

declare module '@ffmpeg/core/wasm?url' {
  const src: string
  export default src
}
