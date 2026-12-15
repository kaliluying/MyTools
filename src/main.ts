/**
 * 应用入口文件
 * 负责创建Vue应用实例并配置全局插件
 */

// 从Vue核心库导入创建应用的函数
import { createApp } from 'vue'
// 导入Pinia状态管理库的创建函数
import { createPinia } from 'pinia'
// 导入Naive UI按需创建函数及实际使用的组件
import {
  create,
  NAlert,
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NCollapseTransition,
  NConfigProvider,
  NDivider,
  NEmpty,
  NGrid,
  NGridItem,
  NH1,
  NH2,
  NH3,
  NIcon,
  NInput,
  NInputNumber,
  NMessageProvider,
  NModal,
  NProgress,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  NText,
} from 'naive-ui'
// 导入根组件
import App from './App.vue'
// 导入路由配置
import router from './router'
import './styles/design-tokens.css'
import './styles/mobile.css'

const naive = create({
  components: [
    NAlert,
    NButton,
    NCard,
    NCollapse,
    NCollapseItem,
    NCollapseTransition,
    NConfigProvider,
    NDivider,
    NEmpty,
    NGrid,
    NGridItem,
    NH1,
    NH2,
    NH3,
    NIcon,
    NInput,
    NInputNumber,
    NMessageProvider,
    NModal,
    NProgress,
    NRadioButton,
    NRadioGroup,
    NSelect,
    NSpace,
    NSpin,
    NTag,
    NText,
  ],
})

// 创建Vue应用实例，App是根组件
const app = createApp(App)

// 使用Pinia状态管理（类似Vuex，用于组件间共享数据）
app.use(createPinia())
// 使用Vue Router路由（用于页面跳转）
app.use(router)
// 使用Naive UI组件库（提供按钮、卡片等UI组件）
app.use(naive)

// 全局错误处理
app.config.errorHandler = (err, instance, info) => {
  console.error('Global error caught:', err)
  console.error('Component:', instance)
  console.error('Error info:', info)
}

// 将应用挂载到HTML中id为app的元素上
app.mount('#app')
