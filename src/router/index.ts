/**
 * 路由配置文件
 * 定义应用的所有页面路径和对应的组件
 */

// 导入Vue Router的路由创建函数
import { createRouter, createWebHistory } from 'vue-router'
// 导入页面组件
import ToolsHome from '@/views/ToolsHome.vue'
import ToolDetail from '@/views/ToolDetail.vue'
import { getToolById } from '@/data/tools'
import { recordRecentTool } from '@/modules/tool-preferences/storage'

const DEFAULT_TITLE = '我的工具集 - 实用的在线工具集合'

export const resolveDocumentTitle = (
  routeName: string | symbol | null | undefined,
  toolId?: string
): string => {
  if (routeName === 'tool-detail' && toolId) {
    const tool = getToolById(toolId)
    if (tool) {
      return `${tool.name} - 我的工具集`
    }
  }
  return DEFAULT_TITLE
}

// 创建路由实例
const router = createRouter({
  // 使用HTML5的history模式（URL不带#号）
  history: createWebHistory(import.meta.env.BASE_URL),

  // 路由规则数组
  routes: [
    {
      path: '/', // 访问根路径时
      name: 'home', // 路由名称，可用于编程式导航
      component: ToolsHome, // 显示工具首页组件
    },
    {
      path: '/tool/:id', // 动态路由，:id是参数（如/tool/hash-calculator）
      name: 'tool-detail',
      component: ToolDetail, // 显示工具详情页组件
      props: true, // 将路由参数作为props传给组件
    },
    {
      // 捕获所有未匹配的路径（404处理）
      path: '/:pathMatch(.*)*',
      redirect: '/', // 重定向到首页
    },
  ],
})

router.afterEach((to) => {
  const toolId = typeof to.params.id === 'string' ? to.params.id : undefined
  if (typeof document !== 'undefined') {
    document.title = resolveDocumentTitle(to.name, toolId)
  }
  if (to.name === 'tool-detail' && toolId && getToolById(toolId)) {
    recordRecentTool(toolId)
  }
})

// 导出路由实例供main.ts使用
export default router
