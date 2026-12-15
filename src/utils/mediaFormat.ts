/**
 * 媒体文件格式化与文件名计算工具
 */

export interface CompressionStats {
  savedBytes: number
  savedPercent: number
  ratio: number
  isSmaller: boolean
}

/**
 * 格式化文件字节数为可读字符串
 */
export const formatFileSize = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 B'
  }
  if (bytes < 1024) {
    return `${Math.round(bytes)} B`
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

/**
 * 格式化时长（秒）为 MM:SS 或 HH:MM:SS
 */
export const formatDuration = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return '--:--'
  }
  const totalSeconds = Math.round(seconds)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const secs = totalSeconds % 60

  const mm = String(minutes).padStart(2, '0')
  const ss = String(secs).padStart(2, '0')
  if (hours > 0) {
    const hh = String(hours).padStart(2, '0')
    return `${hh}:${mm}:${ss}`
  }
  return `${mm}:${ss}`
}

/**
 * 计算压缩前后体积变化指标
 */
export const calculateCompressionStats = (
  originalBytes: number,
  outputBytes: number,
): CompressionStats => {
  if (!Number.isFinite(originalBytes) || originalBytes <= 0 || !Number.isFinite(outputBytes)) {
    return {
      savedBytes: 0,
      savedPercent: 0,
      ratio: 1,
      isSmaller: false,
    }
  }

  const safeOutput = Math.max(0, outputBytes)
  const savedBytes = originalBytes - safeOutput
  const savedPercent = Math.round((savedBytes / originalBytes) * 1000) / 10
  const ratio = Math.round((safeOutput / originalBytes) * 1000) / 1000

  return {
    savedBytes,
    savedPercent,
    ratio,
    isSmaller: savedBytes > 0,
  }
}

/**
 * 提取小写文件扩展名（不含点号）
 */
export const extractFileExtension = (filename: string, fallback: string): string => {
  const cleanFallback = fallback.replace(/^\.+/, '').toLowerCase() || 'bin'
  const baseName = filename.split(/[/\\]/).pop() ?? ''
  const dotIndex = baseName.lastIndexOf('.')
  if (dotIndex <= 0 || dotIndex === baseName.length - 1) {
    return cleanFallback
  }
  const ext = baseName.slice(dotIndex + 1).toLowerCase()
  return /^[a-z0-9]{1,8}$/.test(ext) ? ext : cleanFallback
}

/**
 * 基于原文件名构建输出文件名
 */
export const buildOutputFilename = (
  originalFilename: string,
  suffix: string,
  extension: string,
): string => {
  const normalizedExt = extension.replace(/^\.+/, '').toLowerCase() || 'bin'
  const baseName = (originalFilename.split(/[/\\]/).pop() ?? '').trim()
  const dotIndex = baseName.lastIndexOf('.')
  const rawStem = dotIndex > 0 ? baseName.slice(0, dotIndex) : baseName
  const safeStem = rawStem.trim() || 'output'
  const cleanSuffix = suffix.trim()

  if (!cleanSuffix) {
    return `${safeStem}.${normalizedExt}`
  }
  return `${safeStem}-${cleanSuffix}.${normalizedExt}`
}
