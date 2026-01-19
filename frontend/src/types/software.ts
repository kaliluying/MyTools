/**
 * 软件相关类型定义文件
 * 定义软件数据的TypeScript接口
 */

/**
 * 软件下载链接接口
 * 表示一个软件的下载链接或相关链接
 */
export interface SoftwareLink {
  label: string   // 链接显示文本（如 "官方网站"、"Windows版下载"）
  url: string     // 实际链接地址
}

/**
 * 软件项目接口
 * 表示一个软件的完整信息
 */
export interface SoftwareItem {
  id: string              // 唯一标识符（用于URL和数据查询）
  name: string            // 软件名称
  icon: string            // 图标（可以是emoji或图片URL）
  description: string     // 简短描述（显示在列表中）
  fullDescription: string // 完整描述（显示在详情页）
  category: string[]      // 分类标签数组（一个软件可以属于多个分类）
  links: SoftwareLink[]   // 下载链接数组（可以有多个下载源）
}

/**
 * 软件分类接口
 * 表示软件的分类类别
 */
export interface SoftwareCategory {
  id: string    // 分类唯一标识符
  name: string  // 分类显示名称
  icon: string  // 分类图标
}
