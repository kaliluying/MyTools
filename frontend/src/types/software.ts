export interface SoftwareLink {
  label: string // 链接标签（如 "官方网站"、"下载页面"）
  url: string // 下载链接
}

export interface SoftwareItem {
  id: string // 唯一标识符
  name: string // 软件名称
  icon: string // 图标（emoji 或图片 URL）
  description: string // 简短描述
  fullDescription: string // 完整描述
  category: string[] // 分类标签数组
  links: SoftwareLink[] // 下载链接数组
}

export interface SoftwareCategory {
  id: string // 分类 ID
  name: string // 分类名称
  icon: string // 分类图标
}
