/**
 * 更新日志数据文件
 * 记录应用的所有版本更新历史
 */

/**
 * 更新日志项接口
 */
export interface ChangelogItem {
  version: string // 版本号（遵循语义化版本规范）
  date: string // 发布日期（YYYY-MM-DD格式）
  type: 'feature' | 'fix' | 'improvement' | 'breaking' // 更新类型
  items: string[] // 更新内容列表
}

/**
 * 更新日志数组
 * 按时间倒序排列（最新的在最前面）
 *
 * 类型说明：
 * - feature: 新功能
 * - fix: 错误修复
 * - improvement: 改进优化
 * - breaking: 破坏性变更（可能影响现有功能）
 */
export const changelog: ChangelogItem[] = [
  {
    version: '1.3.0',
    date: '2026-12-15',
    type: 'feature',
    items: [
      '🔍 工具首页新增关键词检索（⌘K / Ctrl+K）、分类筛选、收藏置顶与最近使用快捷入口',
      '🔄 全站 JSON 备份导入支持无刷新实时生效，并同步纳入工具偏好持久化（兼容旧版备份）',
      '🛡️ 错误边界支持路由切换自动复位，路由跳转同步更新页面标题',
      '📱 新增 PWA 离线支持（Service Worker + Manifest，WASM 核心运行时按需缓存）',
      '🗜️ 压缩大体积软件图标为 WebP，显著降低静态构建产物大小',
      '🧮 抽离资产分配与退休计算器纯业务逻辑并补齐单元测试，新增 CI 与外链巡检工作流',
    ],
  },
  {
    version: '1.2.0',
    date: '2026-02-10',
    type: 'feature',
    items: [
      '🗂️ 新增模块化持久化架构（registry + versioned storage）',
      '💾 新增全站模块数据导出/导入备份（JSON）',
      '📊 资产分配模块支持 legacy 数据自动迁移并参与备份',
      '💪 健康计算器存储升级到 v2，完整保存表单状态与历史记录',
      '💰 退休计算器新增模块化存储并接入备份导出/导入',
      '📚 补充健康/资产/退休模块存储文档，明确版本与迁移策略',
    ],
  },
  {
    version: '1.1.1',
    date: '2026-02-10',
    type: 'improvement',
    items: [
      '🧩 新增差异对比工具，支持文本差异与文件差异比对',
      '📱 接入并优化全局移动端样式，提升小屏阅读与操作体验',
      '⌨️ 工具首页卡片新增键盘可访问性（Enter/Space 可触发）',
      '🎯 新增统一焦点高亮样式，提升可访问性与交互可见性',
      '🎨 抽离基础设计令牌（圆角/玻璃态/阴影）并统一首页与详情页样式',
      '🧩 提取部分组件内联样式为复用 class，降低维护成本',
      '🛠️ 修复前端若干 lint 与模板解析问题，提升构建稳定性',
    ],
  },
  {
    version: '1.1.0',
    date: '2025-12-24',
    type: 'feature',
    items: [
      '💪 新增健康计算器（BMI/体脂率/代谢/饮水）',
      '⚖️ BMI 指数计算与分类（国际/亚太标准）',
      '🔥 每日卡路里需求计算（BMR/TDEE）',
      '📏 体脂率三种计算方法（BMI推导/腰围-体重/美国海军法）',
      '💧 每日饮水量建议与计算',
      '📊 理想体重范围计算',
      '💾 支持保存历史记录',
      '📸 支持导出健康数据为图片',
      '📐 优化界面布局和元素间距',
      '📖 详细的计算方法与原理说明',
    ],
  },
  {
    version: '1.0.0',
    date: '2025-12-24',
    type: 'feature',
    items: [
      '📋 新增版本更新日志功能',
      '🔔 支持版本更新自动提醒',
      '📜 支持查看历史版本记录',
      '💾 使用 localStorage 记录已查看版本',
    ],
  },
  {
    version: '0.9.0',
    date: '2025-12-15',
    type: 'feature',
    items: [
      '📊 新增资产分配计算器组件',
      '💰 支持资产分配方案计算与导出功能',
      '🎨 优化工具组件样式，添加背景模糊效果',
      '📁 实现分类折叠功能，提升交互性',
      '✨ 增强用户界面视觉体验',
    ],
  },
  {
    version: '0.8.0',
    date: '2025-12-10',
    type: 'improvement',
    items: [
      '🔄 重构前端工具集成，新增路由支持',
      '🎭 添加 animejs 动画库，优化组件动画效果',
      '🎨 新增 Naive UI 组件库支持',
      '📱 更新样式和布局，提升用户体验',
      '⚡ 优化工具加载方式',
    ],
  },
  {
    version: '0.7.0',
    date: '2025-12-06',
    type: 'feature',
    items: [
      '💰 新增退休计算器工具组件（FIRE 计算）',
      '🖼️ 添加 html2canvas 支持导出为图片',
      '📊 包含会员订阅支出项',
      '🎨 优化计算器组件样式',
      '🔧 优化管理后台界面',
    ],
  },
  {
    version: '0.6.0',
    date: '2025-12-04',
    type: 'feature',
    items: [
      '🏗️ 新增后端 Django 项目结构及相关配置',
      '📚 添加项目说明文档，详细描述功能特性',
      '📖 完善前后端 README 文件结构',
      '⚙️ 配置技术栈、环境变量及开发指南',
      '🎯 完善前端项目结构',
    ],
  },
  {
    version: '0.5.0',
    date: '2025-11-27',
    type: 'feature',
    items: [
      '📱 添加二维码生成和解析工具',
      '🔐 新增哈希计算功能',
      '🎨 统一整体风格',
      '✨ 优化用户界面一致性',
    ],
  },
  {
    version: '0.4.0',
    date: '2025-11-11',
    type: 'improvement',
    items: ['🌈 引入粒子渐变背景组件', '🎨 优化 App.vue 样式', '✨ 提升视觉效果'],
  },
  {
    version: '0.3.0',
    date: '2025-11-07',
    type: 'feature',
    items: ['📦 增加常用软件下载模块', '🔗 提供官方下载链接集合'],
  },
  {
    version: '0.2.0',
    date: '2025-11-06',
    type: 'improvement',
    items: ['🗑️ 删除冗余样式文件', '🧹 优化项目结构'],
  },
  {
    version: '0.1.0',
    date: '2025-11-05',
    type: 'feature',
    items: [
      '🎉 项目初始化',
      '🎬 增加视频音频合并工具',
      '🏓 增加乒乓球计分工具',
      '🏗️ 搭建基础项目架构',
    ],
  },
]

/**
 * 当前应用版本号
 * 自动从 changelog 数组的第一项获取（最新版本）
 * 如果 changelog 为空，默认返回 '0.0.0'
 */
export const CURRENT_VERSION = changelog[0]?.version || '0.0.0'

/**
 * 获取最新的更新日志
 * @returns 最新的更新日志对象，如果没有则返回null
 */
export const getLatestChangelog = (): ChangelogItem | null => {
  return changelog.length > 0 ? changelog[0] : null
}
