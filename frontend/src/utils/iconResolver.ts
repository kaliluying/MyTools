/**
 * 图标路径解析工具
 * 将后端返回的图标标识符转换为前端可用的URL
 * 
 * 背景知识：
 * - Vite在构建时会将静态资源（如图片）进行hash处理
 * - 原始路径 /src/assets/icons/chrome.png 会变成类似 /assets/chrome-abc123.png
 * - import.meta.glob 会在构建时收集所有匹配的文件并生成映射表
 */

/**
 * 使用Vite的glob导入功能
 * 自动导入 src/assets/icons/ 下所有图标文件
 *
 * 设计说明：
 * - eager: true - 立即加载所有图标，便于构建时生成静态URL映射
 * - 对于图标数量较少的场景（如<100个），此方式简单高效
 * - 如果图标数量很多，可改用 lazy: true 实现动态加载
 *
 * 返回格式示例：
 * {
 *   '/src/assets/icons/chrome.png': '/assets/chrome-abc123.png',
 *   '/src/assets/icons/vscode.png': '/assets/vscode-def456.png'
 * }
 */
const iconModules = import.meta.glob('@/assets/icons/*.{png,jpg,jpeg,svg,webp}', {
  eager: true,
  import: 'default',
})

/**
 * 解析图标路径
 * 将后端返回的图标标识符转换为前端实际可用的URL
 * 
 * 支持三种格式：
 * 1. 文件名：'chrome.png' → '/assets/chrome-abc123.png'
 * 2. 源码路径：'/src/assets/icons/chrome.png' → '/assets/chrome-abc123.png'
 * 3. 完整URL：'http://example.com/icon.png' → 'http://example.com/icon.png'
 * 
 * @param icon - 后端返回的图标标识符
 * @returns 前端可用的图标URL，找不到时返回空字符串
 */
export function resolveIcon(icon?: string): string {
  // 空值检查
  if (!icon) return ''

  // 处理HTTP(S)完整URL
  if (/^https?:\/\//i.test(icon)) {
    // 尝试提取URL中的源码路径片段（适用于开发环境返回完整URL的情况）
    const match = icon.match(/\/src\/assets\/icons\/([^/?#]+)/)
    if (match?.[1]) {
      const key = `/src/assets/icons/${match[1]}`
      const mapped = iconModules[key] as string | undefined
      if (mapped) return mapped
    }
    // 无法提取或映射失败，直接返回原URL
    return icon
  }

  // 处理文件名或源码路径
  // 从路径中提取文件名（支持 'chrome.png' 或 '/src/assets/icons/chrome.png'）
  const filename = icon.split('/').pop() || icon
  
  // 构建映射表的key（固定格式：/src/assets/icons/文件名）
  const key = `/src/assets/icons/${filename}`

  // 从映射表中查找并返回实际URL
  return (iconModules[key] as string) || ''
}
