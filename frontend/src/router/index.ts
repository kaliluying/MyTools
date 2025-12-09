import { createRouter, createWebHistory } from 'vue-router'
import ToolsHome from '@/views/ToolsHome.vue'
import ToolDetail from '@/views/ToolDetail.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: ToolsHome,
    },
    {
      path: '/tool/:id',
      name: 'tool-detail',
      component: ToolDetail,
      props: true,
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
})

export default router
