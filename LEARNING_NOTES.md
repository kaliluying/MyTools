# “我的工具集”学习笔记

## 一、项目概览
- 目标：聚合高频实用小工具，在线即用、免安装，保持轻量与可扩展。
- 形态：Vue 3 + TypeScript + Vite 单页应用，路由承载首页列表与工具详情。
- 元数据驱动：`src/data/tools.ts` 统一维护工具清单（id/name/描述/icon/loader），新增工具只需新增一条记录并提供组件文件。

## 二、核心结构与路由
- 工具与导航：`src/data/tools.ts` 维护工具清单、分类与检索关键词，`src/modules/tool-preferences/` 管理收藏置顶与最近使用，在 `src/views/ToolsHome.vue` 提供 `⌘K / Ctrl+K` 快捷检索与筛选。
- 路由标题与容错：`src/router/index.ts` 在 `afterEach` 动态更新 `document.title` 并记录最近使用，`src/components/ErrorBoundary.vue` 在路由切换时自动复位错误状态。
- 路由定义：`src/router/index.ts`  
  - `/` -> `ToolsHome`（工具列表卡片）  
  - `/tool/:id` -> `ToolDetail`（按 id 懒加载具体工具）  
  - 兜底重定向到 `/`

## 三、页面与流程
- 列表页：`src/views/ToolsHome.vue`  
  - 读取 `tools` 渲染卡片，点击 `router.push({ name: 'tool-detail', params: { id } })` 跳转详情。
- 详情页：`src/views/ToolDetail.vue`  
  - 取路由参数 id → `getToolById` → `defineAsyncComponent` 懒加载组件；提供返回首页按钮与“未找到”兜底；Suspense fallback 显示“加载中...”。

## 四、组件范式（示例）
- 二维码工具：模式切换（生成/解析）、防抖 watch、生成/下载/复制、上传即解析、剪贴板写入，强调错误捕获与 isGenerating/isDecoding 状态。
- 退休计算器：大量 computed（支出合计、FIRE 需求、回报/提取、积累年数等），输入校验封装，实时/失焦双通道处理，格式化展示。
- 懒加载模式：`tools.ts` 使用动态 import，`ToolDetail` 用 `defineAsyncComponent` 包裹，降低首屏体积。

## 五、扩展/新增工具步骤
1. 在 `src/data/tools.ts` 增加记录（id/name/描述/icon/loader 路径确保大小写一致）。
2. 放置对应组件文件于 `src/components`（或约定位置），保持 scoped 样式防止污染。
3. 无需额外路由注册，详情页按 id 自动加载。

## 六、运行与验证
- 环境：Node 20.19+（或 >=22.12）、pnpm 12.29.0，在仓库根目录执行。
- 安装：`pnpm install`
- 开发：`pnpm run dev`
- 构建+类型检查：`pnpm run build`（已验证通过）
- 访问：启动 dev 后浏览器访问首页，点击各工具路由验证加载、交互与 Suspense fallback。

## 七、常见坑
- id 不匹配：路由参数与 `tools` 中 id 不一致会显示“未找到该工具”。
- 懒加载路径/大小写错误：动态 import 路径错误导致组件加载失败。
- 样式污染：未使用 scoped 的全局样式可能影响卡片/背景。
- 权限与兼容：剪贴板/文件读写需 HTTPS 或可信本地；浏览器限制可能导致复制失败。

## 八、性能与体验
- 懒加载减少首屏包体，Suspense 提示加载。
- 栅格卡片 + 玻璃拟态 + hover 动效，提升导航可视反馈。
- 若工具体积大（如 FFmpeg 相关资源），可考虑分包或按需加载提示。

## 九、技术栈速览
- 框架：Vue 3（<script setup> + Composition API）
- 路由：Vue Router 4（命名路由 + 参数）
- 构建：Vite 7
- 工具依赖：FFmpeg wasm、QRCode/jsQR、html2canvas 等

## 十、后续可学方向
- 后续方向：可继续补充 Playwright E2E 交互回归测试或按需扩展更多离线小工具。
- 复杂交互的可访问性（键盘操作、ARIA 标注）。
- 构建体积优化（分包、CDN、资源懒加载策略）。

