/// <reference types="vite/client" />

// animejs v4 自带类型定义，无需手动声明

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<object, object, unknown>
  export default component
}
