/**
 * 图片压缩、尺寸调整与格式转换工具（纯算法 + 浏览器 Canvas 编码封装）
 */

export type ImageOutputFormat = 'image/webp' | 'image/jpeg' | 'image/png'
export type ImageProcessMode = 'target-size' | 'manual'
export type SizeUnit = 'KB' | 'MB'

export interface ImageFormatConfig {
  label: string
  extension: string
  mimeType: ImageOutputFormat
  lossy: boolean
}

export const IMAGE_OUTPUT_FORMATS: Record<ImageOutputFormat, ImageFormatConfig> = {
  'image/webp': {
    label: 'WebP（推荐，高压缩比且支持透明）',
    extension: 'webp',
    mimeType: 'image/webp',
    lossy: true,
  },
  'image/jpeg': {
    label: 'JPEG（通用兼容，透明背景将填充底色）',
    extension: 'jpg',
    mimeType: 'image/jpeg',
    lossy: true,
  },
  'image/png': {
    label: 'PNG（无损压缩，通过缩放尺寸减小体积）',
    extension: 'png',
    mimeType: 'image/png',
    lossy: false,
  },
}

/**
 * 根据 MIME 类型推断扩展名
 */
export const getImageExtensionFromMime = (mime: string): string => {
  const normalized = mime.toLowerCase()
  if (normalized === 'image/jpeg' || normalized === 'image/jpg') {
    return 'jpg'
  }
  if (normalized === 'image/webp') {
    return 'webp'
  }
  if (normalized === 'image/png') {
    return 'png'
  }
  if (normalized === 'image/avif') {
    return 'avif'
  }
  if (normalized === 'image/gif') {
    return 'gif'
  }
  return 'png'
}

export interface ImageEncodeParams {
  width: number
  height: number
  mimeType: ImageOutputFormat
  quality: number
}

export interface ImageEncodeOutput {
  size: number
  blob: Blob
}

export type ImageEncoder = (params: ImageEncodeParams) => Promise<ImageEncodeOutput>

export interface ResizedDimensions {
  width: number
  height: number
  resized: boolean
}

export interface TargetSizeCompressOptions {
  originalWidth: number
  originalHeight: number
  targetBytes: number
  mimeType: ImageOutputFormat
  maxWidth?: number
  maxHeight?: number
  allowDownscale?: boolean
  minQuality?: number
  maxQuality?: number
  qualityIterations?: number
  minDimension?: number
  downscaleStep?: number
  maxDownscaleRounds?: number
}

export interface TargetSizeCompressResult {
  blob: Blob
  size: number
  width: number
  height: number
  quality: number
  mimeType: ImageOutputFormat
  reachedTarget: boolean
  downscaled: boolean
  resized: boolean
  attempts: number
}

export interface ManualCompressOptions {
  originalWidth: number
  originalHeight: number
  mimeType: ImageOutputFormat
  quality: number
  maxWidth?: number
  maxHeight?: number
}

export interface ManualCompressResult {
  blob: Blob
  size: number
  width: number
  height: number
  quality: number
  mimeType: ImageOutputFormat
  resized: boolean
}

/**
 * 将用户输入的 KB/MB 数值换算为字节数
 */
export const convertSizeToBytes = (value: number, unit: SizeUnit): number => {
  if (!Number.isFinite(value) || value <= 0) {
    return 0
  }
  const multiplier = unit === 'MB' ? 1024 * 1024 : 1024
  return Math.round(value * multiplier)
}

/**
 * 等比计算目标宽高（仅缩小不放大）
 */
export const calculateResizedDimensions = (
  originalWidth: number,
  originalHeight: number,
  maxWidth?: number,
  maxHeight?: number,
): ResizedDimensions => {
  if (
    !Number.isFinite(originalWidth) ||
    originalWidth <= 0 ||
    !Number.isFinite(originalHeight) ||
    originalHeight <= 0
  ) {
    throw new Error('图片原始宽高必须为正数')
  }

  let scale = 1
  if (
    maxWidth !== undefined &&
    Number.isFinite(maxWidth) &&
    maxWidth > 0 &&
    originalWidth > maxWidth
  ) {
    scale = Math.min(scale, maxWidth / originalWidth)
  }
  if (
    maxHeight !== undefined &&
    Number.isFinite(maxHeight) &&
    maxHeight > 0 &&
    originalHeight > maxHeight
  ) {
    scale = Math.min(scale, maxHeight / originalHeight)
  }

  const width = Math.max(1, Math.round(originalWidth * scale))
  const height = Math.max(1, Math.round(originalHeight * scale))

  return {
    width,
    height,
    resized: width !== originalWidth || height !== originalHeight,
  }
}

interface EncodedCandidate {
  blob: Blob
  size: number
  width: number
  height: number
  quality: number
}

const roundQuality = (q: number): number => Math.round(q * 1000) / 1000

/**
 * 按指定目标体积压缩图片（二分搜索最佳画质，并在需要时逐步缩小分辨率）
 */
export const compressImageToTargetSize = async (
  options: TargetSizeCompressOptions,
  encoder: ImageEncoder,
): Promise<TargetSizeCompressResult> => {
  const {
    originalWidth,
    originalHeight,
    targetBytes,
    mimeType,
    maxWidth,
    maxHeight,
    allowDownscale = true,
    minQuality = 0.08,
    maxQuality = 0.96,
    qualityIterations = 8,
    minDimension = 160,
    downscaleStep = 0.85,
    maxDownscaleRounds = 10,
  } = options

  if (
    !Number.isFinite(originalWidth) ||
    originalWidth <= 0 ||
    !Number.isFinite(originalHeight) ||
    originalHeight <= 0
  ) {
    throw new Error('图片尺寸无效，无法压缩')
  }
  if (!Number.isFinite(targetBytes) || targetBytes <= 0) {
    throw new Error('目标文件大小必须大于 0')
  }

  const clampedMinQ = Math.min(0.95, Math.max(0.05, minQuality))
  const clampedMaxQ = Math.min(1, Math.max(clampedMinQ, maxQuality))
  const isLossy = IMAGE_OUTPUT_FORMATS[mimeType].lossy

  let attempts = 0

  const encodeAt = async (
    width: number,
    height: number,
    quality: number,
  ): Promise<EncodedCandidate> => {
    attempts += 1
    const normalizedQuality = isLossy ? roundQuality(quality) : 1
    const output = await encoder({
      width,
      height,
      mimeType,
      quality: normalizedQuality,
    })
    return {
      blob: output.blob,
      size: output.size,
      width,
      height,
      quality: normalizedQuality,
    }
  }

  const searchQualityAtDimensions = async (
    width: number,
    height: number,
    knownMin?: EncodedCandidate,
  ): Promise<{ hit: EncodedCandidate | null; smallest: EncodedCandidate }> => {
    if (!isLossy) {
      const pngResult = await encodeAt(width, height, 1)
      return {
        hit: pngResult.size <= targetBytes ? pngResult : null,
        smallest: pngResult,
      }
    }

    const maxCandidate = await encodeAt(width, height, clampedMaxQ)
    if (maxCandidate.size <= targetBytes) {
      return {
        hit: maxCandidate,
        smallest: maxCandidate,
      }
    }

    const minCandidate = knownMin ?? (await encodeAt(width, height, clampedMinQ))
    if (minCandidate.size > targetBytes) {
      return {
        hit: null,
        smallest: minCandidate.size <= maxCandidate.size ? minCandidate : maxCandidate,
      }
    }

    let low = clampedMinQ
    let high = clampedMaxQ
    let bestFit = minCandidate
    let smallest = minCandidate

    for (let i = 0; i < qualityIterations; i++) {
      const mid = roundQuality((low + high) / 2)
      if (mid <= low || mid >= high) {
        break
      }
      const candidate = await encodeAt(width, height, mid)
      if (candidate.size < smallest.size) {
        smallest = candidate
      }
      if (candidate.size <= targetBytes) {
        bestFit = candidate
        low = mid
      } else {
        high = mid
      }
    }

    return {
      hit: bestFit,
      smallest,
    }
  }

  const initial = calculateResizedDimensions(originalWidth, originalHeight, maxWidth, maxHeight)
  const initialSearch = await searchQualityAtDimensions(initial.width, initial.height)

  if (initialSearch.hit) {
    return {
      ...initialSearch.hit,
      mimeType,
      reachedTarget: true,
      downscaled: false,
      resized:
        initialSearch.hit.width !== originalWidth || initialSearch.hit.height !== originalHeight,
      attempts,
    }
  }

  let overallSmallest = initialSearch.smallest

  if (!allowDownscale) {
    return {
      ...overallSmallest,
      mimeType,
      reachedTarget: false,
      downscaled: false,
      resized: overallSmallest.width !== originalWidth || overallSmallest.height !== originalHeight,
      attempts,
    }
  }

  let currentWidth = initial.width
  let currentHeight = initial.height
  let currentScale = 1
  let didDownscale = false

  for (let round = 0; round < maxDownscaleRounds; round++) {
    currentScale *= downscaleStep
    const nextWidth = Math.max(1, Math.round(initial.width * currentScale))
    const nextHeight = Math.max(1, Math.round(initial.height * currentScale))

    if (
      Math.max(nextWidth, nextHeight) < minDimension ||
      (nextWidth >= currentWidth && nextHeight >= currentHeight)
    ) {
      break
    }

    currentWidth = nextWidth
    currentHeight = nextHeight
    didDownscale = true

    if (!isLossy) {
      const pngCandidate = await encodeAt(currentWidth, currentHeight, 1)
      if (pngCandidate.size < overallSmallest.size) {
        overallSmallest = pngCandidate
      }
      if (pngCandidate.size <= targetBytes) {
        return {
          ...pngCandidate,
          mimeType,
          reachedTarget: true,
          downscaled: true,
          resized: true,
          attempts,
        }
      }
      continue
    }

    const probeMin = await encodeAt(currentWidth, currentHeight, clampedMinQ)
    if (probeMin.size < overallSmallest.size) {
      overallSmallest = probeMin
    }
    if (probeMin.size > targetBytes) {
      continue
    }

    const downscaledSearch = await searchQualityAtDimensions(currentWidth, currentHeight, probeMin)
    if (downscaledSearch.smallest.size < overallSmallest.size) {
      overallSmallest = downscaledSearch.smallest
    }
    if (downscaledSearch.hit) {
      return {
        ...downscaledSearch.hit,
        mimeType,
        reachedTarget: true,
        downscaled: true,
        resized: true,
        attempts,
      }
    }
  }

  return {
    ...overallSmallest,
    mimeType,
    reachedTarget: false,
    downscaled: didDownscale,
    resized: overallSmallest.width !== originalWidth || overallSmallest.height !== originalHeight,
    attempts,
  }
}

/**
 * 按指定质量与最大宽高压缩图片
 */
export const compressImageWithQuality = async (
  options: ManualCompressOptions,
  encoder: ImageEncoder,
): Promise<ManualCompressResult> => {
  const { originalWidth, originalHeight, mimeType, quality, maxWidth, maxHeight } = options
  const isLossy = IMAGE_OUTPUT_FORMATS[mimeType].lossy
  const targetDimensions = calculateResizedDimensions(
    originalWidth,
    originalHeight,
    maxWidth,
    maxHeight,
  )
  const clampedQuality = isLossy
    ? roundQuality(Math.min(1, Math.max(0.05, Number.isFinite(quality) ? quality : 0.8)))
    : 1

  const output = await encoder({
    width: targetDimensions.width,
    height: targetDimensions.height,
    mimeType,
    quality: clampedQuality,
  })

  return {
    blob: output.blob,
    size: output.size,
    width: targetDimensions.width,
    height: targetDimensions.height,
    quality: clampedQuality,
    mimeType,
    resized: targetDimensions.resized,
  }
}

/**
 * 在浏览器端加载图片文件并解析真实尺寸
 */
export const loadImageFromFile = async (
  file: File,
): Promise<{ image: HTMLImageElement; width: number; height: number }> => {
  const objectUrl = URL.createObjectURL(file)
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('无法解码该图片文件，请更换常见图片格式重试'))
      img.src = objectUrl
    })

    const width = image.naturalWidth || image.width
    const height = image.naturalHeight || image.height
    if (width <= 0 || height <= 0) {
      throw new Error('图片尺寸无效')
    }

    return { image, width, height }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

/**
 * 使用浏览器 Canvas 将图片源编码为指定格式和大小的 Blob
 */
export const encodeCanvasToBlob = async (
  image: CanvasImageSource,
  params: ImageEncodeParams & { backgroundColor?: string },
): Promise<ImageEncodeOutput> => {
  const { width, height, mimeType, quality, backgroundColor = '#ffffff' } = params
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))

  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('浏览器 Canvas 2D 上下文不可用')
  }

  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  if (mimeType === 'image/jpeg') {
    ctx.fillStyle = backgroundColor
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }

  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) {
          resolve(result)
        } else {
          reject(new Error('浏览器图片编码失败，请尝试更换输出格式或缩小尺寸'))
        }
      },
      mimeType,
      mimeType === 'image/png' ? undefined : quality,
    )
  })

  return {
    blob,
    size: blob.size,
  }
}
