import { describe, expect, it } from 'vitest'
import {
  calculateResizedDimensions,
  compressImageToTargetSize,
  compressImageWithQuality,
  convertSizeToBytes,
  getImageExtensionFromMime,
  type ImageEncoder,
} from '@/utils/imageProcessor'

/**
 * 确定性模拟编码器：
 * - 有损格式（WebP/JPEG）大小约等于 width * height * quality * 0.25（最低 300B）
 * - PNG 无损格式大小固定约等于 width * height * 0.35（忽略 quality）
 */
const createDeterministicEncoder = (
  lossyBytesPerPixel = 0.25,
  pngBytesPerPixel = 0.35,
): ImageEncoder => {
  return async ({ width, height, mimeType, quality }) => {
    const pixels = width * height
    const size =
      mimeType === 'image/png'
        ? Math.max(400, Math.round(pixels * pngBytesPerPixel))
        : Math.max(300, Math.round(pixels * (0.04 + quality * lossyBytesPerPixel)))
    return {
      size,
      blob: new Blob([new Uint8Array(Math.min(size, 64))], { type: mimeType }),
    }
  }
}

describe('imageProcessor helpers', () => {
  it('converts KB and MB target sizes to bytes', () => {
    expect(convertSizeToBytes(100, 'KB')).toBe(102400)
    expect(convertSizeToBytes(2, 'MB')).toBe(2097152)
    expect(convertSizeToBytes(0, 'KB')).toBe(0)
    expect(convertSizeToBytes(-5, 'MB')).toBe(0)
    expect(convertSizeToBytes(Number.NaN, 'KB')).toBe(0)
  })

  it('infers extension from mime type', () => {
    expect(getImageExtensionFromMime('image/jpeg')).toBe('jpg')
    expect(getImageExtensionFromMime('image/webp')).toBe('webp')
    expect(getImageExtensionFromMime('image/png')).toBe('png')
    expect(getImageExtensionFromMime('image/avif')).toBe('avif')
  })

  it('calculates aspect-ratio-preserving downscaled dimensions without upscaling', () => {
    expect(calculateResizedDimensions(2000, 1000)).toEqual({
      width: 2000,
      height: 1000,
      resized: false,
    })

    // 不允许放大
    expect(calculateResizedDimensions(800, 600, 1920, 1080)).toEqual({
      width: 800,
      height: 600,
      resized: false,
    })

    // 仅限制最大宽度
    expect(calculateResizedDimensions(2000, 1000, 1000)).toEqual({
      width: 1000,
      height: 500,
      resized: true,
    })

    // 仅限制最大高度
    expect(calculateResizedDimensions(2000, 1000, undefined, 250)).toEqual({
      width: 500,
      height: 250,
      resized: true,
    })

    // 同时限制宽和高时取更严格缩放比
    expect(calculateResizedDimensions(2000, 1000, 1200, 400)).toEqual({
      width: 800,
      height: 400,
      resized: true,
    })
  })

  it('takes fast path when maxQuality already fits under targetBytes', async () => {
    const encoder = createDeterministicEncoder()
    // 1000x500 * (0.04 + 0.96*0.25) = 500_000 * 0.28 = 140_000 bytes
    const res = await compressImageToTargetSize(
      {
        originalWidth: 1000,
        originalHeight: 500,
        targetBytes: 200_000,
        mimeType: 'image/webp',
      },
      encoder,
    )

    expect(res.reachedTarget).toBe(true)
    expect(res.downscaled).toBe(false)
    expect(res.quality).toBe(0.96)
    expect(res.size).toBeLessThanOrEqual(200_000)
    expect(res.attempts).toBe(1)
  })

  it('uses binary search on quality without downscaling when achievable at full resolution', async () => {
    const encoder = createDeterministicEncoder()
    // 1000x500 = 500k px -> minQ(0.08): 30k B, maxQ(0.96): 140k B
    const targetBytes = 80_000
    const res = await compressImageToTargetSize(
      {
        originalWidth: 1000,
        originalHeight: 500,
        targetBytes,
        mimeType: 'image/jpeg',
      },
      encoder,
    )

    expect(res.reachedTarget).toBe(true)
    expect(res.downscaled).toBe(false)
    expect(res.width).toBe(1000)
    expect(res.height).toBe(500)
    expect(res.size).toBeLessThanOrEqual(targetBytes)
    // 目标 80k 对应 q ≈ (0.16 - 0.04) / 0.25 = 0.48
    expect(res.quality).toBeGreaterThan(0.45)
    expect(res.quality).toBeLessThanOrEqual(0.49)
  })

  it('progressively downscales when minQuality still exceeds targetBytes and allowDownscale is true', async () => {
    const encoder = createDeterministicEncoder()
    // 2000x1000 = 2M px -> 在原尺寸下即使 minQ=0.08 体积也达 120_000 B
    const targetBytes = 50_000
    const res = await compressImageToTargetSize(
      {
        originalWidth: 2000,
        originalHeight: 1000,
        targetBytes,
        mimeType: 'image/webp',
        allowDownscale: true,
      },
      encoder,
    )

    expect(res.reachedTarget).toBe(true)
    expect(res.downscaled).toBe(true)
    expect(res.resized).toBe(true)
    expect(res.width).toBeLessThan(2000)
    expect(res.height).toBeLessThan(1000)
    expect(res.size).toBeLessThanOrEqual(targetBytes)
  })

  it('does not downscale when allowDownscale is false and returns unreached smallest', async () => {
    const encoder = createDeterministicEncoder()
    const res = await compressImageToTargetSize(
      {
        originalWidth: 2000,
        originalHeight: 1000,
        targetBytes: 50_000,
        mimeType: 'image/jpeg',
        allowDownscale: false,
      },
      encoder,
    )

    expect(res.reachedTarget).toBe(false)
    expect(res.downscaled).toBe(false)
    expect(res.width).toBe(2000)
    expect(res.height).toBe(1000)
    expect(res.quality).toBe(0.08)
    expect(res.size).toBe(120_000)
  })

  it('compresses lossless PNG via resolution scaling to reach targetBytes', async () => {
    const encoder = createDeterministicEncoder()
    // 1000x1000 PNG = 350_000 B，缩小至 400px 以内后可低于 60_000 B
    const res = await compressImageToTargetSize(
      {
        originalWidth: 1000,
        originalHeight: 1000,
        targetBytes: 60_000,
        mimeType: 'image/png',
        allowDownscale: true,
      },
      encoder,
    )

    expect(res.reachedTarget).toBe(true)
    expect(res.downscaled).toBe(true)
    expect(res.quality).toBe(1)
    expect(res.size).toBeLessThanOrEqual(60_000)
  })

  it('stops gracefully at minDimension when target size is unrealistically small', async () => {
    const encoder = createDeterministicEncoder()
    const res = await compressImageToTargetSize(
      {
        originalWidth: 1000,
        originalHeight: 500,
        targetBytes: 100,
        mimeType: 'image/webp',
        allowDownscale: true,
        minDimension: 160,
      },
      encoder,
    )

    expect(res.reachedTarget).toBe(false)
    expect(res.downscaled).toBe(true)
    expect(Math.max(res.width, res.height)).toBeGreaterThanOrEqual(160)
  })

  it('supports manual quality and max dimension compression', async () => {
    const encoder = createDeterministicEncoder()
    const webp = await compressImageWithQuality(
      {
        originalWidth: 1600,
        originalHeight: 1200,
        mimeType: 'image/webp',
        quality: 0.75,
        maxWidth: 800,
      },
      encoder,
    )

    expect(webp.width).toBe(800)
    expect(webp.height).toBe(600)
    expect(webp.quality).toBe(0.75)
    expect(webp.resized).toBe(true)

    const png = await compressImageWithQuality(
      {
        originalWidth: 800,
        originalHeight: 600,
        mimeType: 'image/png',
        quality: 0.2,
      },
      encoder,
    )
    expect(png.quality).toBe(1)
    expect(png.resized).toBe(false)
  })
})
