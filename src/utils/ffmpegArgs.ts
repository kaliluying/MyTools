/**
 * FFmpeg 命令参数构建与压缩码率计算工具
 */

export type FFmpegMode = 'merge' | 'extract-audio' | 'compress-video'
export type AudioExtractFormat = 'mp3' | 'm4a' | 'wav'
export type AudioBitrate = '128k' | '192k' | '320k'
export type VideoCompressStrategy = 'auto' | 'target-size'
export type VideoCompressPreset = 'light' | 'balanced' | 'compact'
export type VideoMaxResolution = 'original' | '1080' | '720' | '480'

export interface AudioExtractFormatConfig {
  label: string
  extension: AudioExtractFormat
  mimeType: string
  supportsBitrate: boolean
}

export const AUDIO_EXTRACT_FORMATS: Record<AudioExtractFormat, AudioExtractFormatConfig> = {
  mp3: {
    label: 'MP3（通用兼容）',
    extension: 'mp3',
    mimeType: 'audio/mpeg',
    supportsBitrate: true,
  },
  m4a: {
    label: 'M4A / AAC（高音质低体积）',
    extension: 'm4a',
    mimeType: 'audio/mp4',
    supportsBitrate: true,
  },
  wav: {
    label: 'WAV（无损未压缩）',
    extension: 'wav',
    mimeType: 'audio/wav',
    supportsBitrate: false,
  },
}

export interface VideoCompressPresetConfig {
  label: string
  description: string
  crf: number
  audioBitrateKbps: number
  defaultMaxResolution: VideoMaxResolution
}

export const VIDEO_COMPRESS_PRESETS: Record<VideoCompressPreset, VideoCompressPresetConfig> = {
  light: {
    label: '轻度压缩',
    description: '尽量保留原画质与原分辨率，适度减重',
    crf: 24,
    audioBitrateKbps: 128,
    defaultMaxResolution: 'original',
  },
  balanced: {
    label: '均衡压缩（推荐）',
    description: '保持最高 1080p 清晰观感并明显减小体积',
    crf: 28,
    audioBitrateKbps: 128,
    defaultMaxResolution: '1080',
  },
  compact: {
    label: '强力压缩',
    description: '限制最高 720p 并大幅瘦身，适合聊天与网页发送',
    crf: 32,
    audioBitrateKbps: 96,
    defaultMaxResolution: '720',
  },
}

export interface BuildMergeArgsOptions {
  videoInputName: string
  audioInputName: string
  outputName: string
}

/**
 * 构建视频音频合并命令参数
 */
export const buildMergeArgs = ({
  videoInputName,
  audioInputName,
  outputName,
}: BuildMergeArgsOptions): string[] => [
  '-i',
  videoInputName,
  '-i',
  audioInputName,
  '-map',
  '0:v:0',
  '-map',
  '1:a:0',
  '-c:v',
  'copy',
  '-c:a',
  'aac',
  '-shortest',
  '-movflags',
  '+faststart',
  outputName,
]

export interface BuildExtractAudioArgsOptions {
  inputName: string
  outputName: string
  format: AudioExtractFormat
  bitrate?: AudioBitrate
}

/**
 * 构建从视频提取音频的 FFmpeg 命令参数
 */
export const buildExtractAudioArgs = ({
  inputName,
  outputName,
  format,
  bitrate = '192k',
}: BuildExtractAudioArgsOptions): string[] => {
  if (format === 'wav') {
    return ['-i', inputName, '-vn', '-c:a', 'pcm_s16le', outputName]
  }
  if (format === 'm4a') {
    return [
      '-i',
      inputName,
      '-vn',
      '-c:a',
      'aac',
      '-b:a',
      bitrate,
      '-movflags',
      '+faststart',
      outputName,
    ]
  }
  return ['-i', inputName, '-vn', '-c:a', 'libmp3lame', '-b:a', bitrate, outputName]
}

/**
 * 构建保持偶数宽高的视频缩放滤镜（避免 libx264 + yuv420p 奇数像素报错）
 */
export const buildVideoScaleFilter = (maxResolution: VideoMaxResolution): string => {
  if (maxResolution === 'original') {
    return 'scale=trunc(iw/2)*2:trunc(ih/2)*2'
  }
  return `scale=-2:'min(ih,${maxResolution})',scale=trunc(iw/2)*2:trunc(ih/2)*2`
}

export interface CalculateTargetVideoBitrateOptions {
  targetSizeMB: number
  durationSec: number
  muteAudio?: boolean
  audioBitrateKbps?: number
}

export interface TargetVideoBitrateResult {
  videoBitrateKbps: number
  audioBitrateKbps: number
  estimatedTotalKbps: number
  isClampedToMin: boolean
}

const MIN_VIDEO_BITRATE_KBPS = 150
const MAX_VIDEO_BITRATE_KBPS = 20000

/**
 * 根据目标体积（MB）与视频时长（秒）计算目标视频比特率
 */
export const calculateTargetVideoBitrateKbps = ({
  targetSizeMB,
  durationSec,
  muteAudio = false,
  audioBitrateKbps,
}: CalculateTargetVideoBitrateOptions): TargetVideoBitrateResult => {
  if (!Number.isFinite(targetSizeMB) || targetSizeMB <= 0) {
    throw new Error('目标文件大小必须大于 0 MB')
  }
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    throw new Error('无法读取视频有效时长，请改用智能自动压缩模式')
  }

  // 预留约 6% MP4 封装与索引开销
  const usableBits = targetSizeMB * 1024 * 1024 * 8 * 0.94
  const totalKbps = usableBits / (durationSec * 1000)

  let effectiveAudioKbps = 0
  if (!muteAudio) {
    if (
      audioBitrateKbps !== undefined &&
      Number.isFinite(audioBitrateKbps) &&
      audioBitrateKbps > 0
    ) {
      effectiveAudioKbps = Math.round(audioBitrateKbps)
    } else {
      effectiveAudioKbps = totalKbps < 400 ? 64 : totalKbps < 800 ? 96 : 128
    }
  }

  const rawVideoKbps = Math.floor(totalKbps - effectiveAudioKbps)
  const isClampedToMin = rawVideoKbps < MIN_VIDEO_BITRATE_KBPS
  const videoBitrateKbps = Math.min(
    MAX_VIDEO_BITRATE_KBPS,
    Math.max(MIN_VIDEO_BITRATE_KBPS, rawVideoKbps),
  )

  return {
    videoBitrateKbps,
    audioBitrateKbps: effectiveAudioKbps,
    estimatedTotalKbps: videoBitrateKbps + effectiveAudioKbps,
    isClampedToMin,
  }
}

export interface BuildCompressVideoArgsOptions {
  inputName: string
  outputName: string
  strategy: VideoCompressStrategy
  preset: VideoCompressPreset
  maxResolution: VideoMaxResolution
  muteAudio?: boolean
  targetSizeMB?: number
  durationSec?: number
}

/**
 * 构建视频压缩命令参数
 */
export const buildCompressVideoArgs = ({
  inputName,
  outputName,
  strategy,
  preset,
  maxResolution,
  muteAudio = false,
  targetSizeMB,
  durationSec,
}: BuildCompressVideoArgsOptions): string[] => {
  const args: string[] = [
    '-i',
    inputName,
    '-map',
    '0:v:0',
    ...(muteAudio ? ['-an'] : ['-map', '0:a:0?']),
    '-vf',
    buildVideoScaleFilter(maxResolution),
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-pix_fmt',
    'yuv420p',
  ]

  if (strategy === 'target-size') {
    const bitrate = calculateTargetVideoBitrateKbps({
      targetSizeMB: targetSizeMB ?? 0,
      durationSec: durationSec ?? 0,
      muteAudio,
    })
    args.push(
      '-b:v',
      `${bitrate.videoBitrateKbps}k`,
      '-maxrate',
      `${Math.round(bitrate.videoBitrateKbps * 1.2)}k`,
      '-bufsize',
      `${Math.round(bitrate.videoBitrateKbps * 2)}k`,
    )
    if (!muteAudio) {
      args.push('-c:a', 'aac', '-b:a', `${bitrate.audioBitrateKbps}k`)
    }
  } else {
    const presetConfig = VIDEO_COMPRESS_PRESETS[preset]
    args.push('-crf', String(presetConfig.crf))
    if (!muteAudio) {
      args.push('-c:a', 'aac', '-b:a', `${presetConfig.audioBitrateKbps}k`)
    }
  }

  args.push('-movflags', '+faststart', outputName)
  return args
}

/**
 * 根据 FFmpeg 日志诊断常见失败原因
 */
export const diagnoseFFmpegError = (mode: FFmpegMode, logs: string[]): string => {
  const combined = logs.join('\n').toLowerCase()

  if (
    mode === 'extract-audio' &&
    (combined.includes('does not contain any stream') || combined.includes('matches no streams'))
  ) {
    return '该视频文件未检测到音频轨道，无法提取音频'
  }

  if (combined.includes('invalid data found')) {
    return '文件格式异常或已损坏，FFmpeg 无法解析'
  }

  if (combined.includes('out of memory') || combined.includes('cannot allocate memory')) {
    return '浏览器内存不足，请尝试更小的视频文件或降低输出分辨率'
  }

  if (mode === 'extract-audio') {
    return '音频提取失败，请检查视频文件是否包含有效音轨'
  }
  if (mode === 'compress-video') {
    return '视频压缩失败，请尝试调整压缩参数或更换输入视频'
  }
  return '音视频合并失败，请确认视频与音频文件格式正常'
}
