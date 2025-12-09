const iconModules = import.meta.glob('@/assets/icons/*.{png,jpg,jpeg,svg,webp}', {
  eager: true,
  import: 'default',
})

// 将后端返回的文件名或源码路径映射为打包后的实际 URL。
export function resolveIcon(icon?: string): string {
  if (!icon) return ''

  // 处理 http(s) 完整 URL：若包含源码路径片段，则提取文件名后映射；否则直接返回
  if (/^https?:\/\//i.test(icon)) {
    const match = icon.match(/\/src\/assets\/icons\/([^/?#]+)/)
    if (match?.[1]) {
      const key = `/src/assets/icons/${match[1]}`
      const mapped = iconModules[key] as string | undefined
      if (mapped) return mapped
    }
    return icon
  }

  // 支持后端传 filename 或 /src/assets/icons/filename
  const filename = icon.split('/').pop() || icon
  const key = `/src/assets/icons/${filename}`

  return (iconModules[key] as string) || ''
}
