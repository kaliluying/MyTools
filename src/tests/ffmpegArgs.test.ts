import { describe, expect, it } from 'vitest'
import {
  buildCompressVideoArgs,
  buildExtractAudioArgs,
  buildMergeArgs,
  buildVideoScaleFilter,
  calculateTargetVideoBitrateKbps,
  diagnoseFFmpegError,
} from '@/utils/ffmpegArgs'
import {
  buildOutputFilename,
  calculateCompressionStats,
  extractFileExtension,
  formatDuration,
  formatFileSize,
} from '@/utils/mediaFormat'

describe('mediaFormat helpers', () => {
  it('formats file sizes across B, KB, MB and GB', () => {
    expect(formatFileSize(0)).toBe('0 B')
    expect(formatFileSize(-10)).toBe('0 B')
    expect(formatFileSize(Number.NaN)).toBe('0 B')
    expect(formatFileSize(512)).toBe('512 B')
    expect(formatFileSize(1536)).toBe('1.5 KB')
    expect(formatFileSize(2.5 * 1024 * 1024)).toBe('2.50 MB')
    expect(formatFileSize(1.25 * 1024 * 1024 * 1024)).toBe('1.25 GB')
  })

  it('formats durations into MM:SS and HH:MM:SS', () => {
    expect(formatDuration(0)).toBe('--:--')
    expect(formatDuration(Number.NaN)).toBe('--:--')
    expect(formatDuration(65)).toBe('01:05')
    expect(formatDuration(3661)).toBe('01:01:01')
  })

  it('calculates compression statistics safely', () => {
    expect(calculateCompressionStats(0, 100)).toEqual({
      savedBytes: 0,
      savedPercent: 0,
      ratio: 1,
      isSmaller: false,
    })

    expect(calculateCompressionStats(1000, 400)).toEqual({
      savedBytes: 600,
      savedPercent: 60,
      ratio: 0.4,
      isSmaller: true,
    })

    expect(calculateCompressionStats(1000, 1250)).toEqual({
      savedBytes: -250,
      savedPercent: -25,
      ratio: 1.25,
      isSmaller: false,
    })
  })

  it('extracts lowercase extensions and builds safe output filenames', () => {
    expect(extractFileExtension('demo.MOV', 'mp4')).toBe('mov')
    expect(extractFileExtension('C:\\path\\clip.mkv', 'mp4')).toBe('mkv')
    expect(extractFileExtension('noext', 'mp4')).toBe('mp4')
    expect(extractFileExtension('.hidden', 'mp4')).toBe('mp4')

    expect(buildOutputFilename('vacation.mov', 'compressed', '.MP4')).toBe(
      'vacation-compressed.mp4',
    )
    expect(buildOutputFilename('track', '', 'mp3')).toBe('track.mp3')
    expect(buildOutputFilename('.gitignore', 'audio', 'wav')).toBe('.gitignore-audio.wav')
    expect(buildOutputFilename('   ', 'merged', 'mp4')).toBe('output-merged.mp4')
  })
})

describe('ffmpegArgs builders', () => {
  it('builds video/audio merge arguments with explicit stream mapping', () => {
    expect(
      buildMergeArgs({
        videoInputName: 'input_video.mov',
        audioInputName: 'input_audio.m4a',
        outputName: 'output.mp4',
      }),
    ).toEqual([
      '-i',
      'input_video.mov',
      '-i',
      'input_audio.m4a',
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
      'output.mp4',
    ])
  })

  it('builds audio extraction arguments for mp3, m4a and wav', () => {
    expect(
      buildExtractAudioArgs({
        inputName: 'v.mp4',
        outputName: 'a.mp3',
        format: 'mp3',
        bitrate: '320k',
      }),
    ).toEqual(['-i', 'v.mp4', '-vn', '-c:a', 'libmp3lame', '-b:a', '320k', 'a.mp3'])

    expect(
      buildExtractAudioArgs({
        inputName: 'v.mp4',
        outputName: 'a.m4a',
        format: 'm4a',
        bitrate: '192k',
      }),
    ).toEqual([
      '-i',
      'v.mp4',
      '-vn',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-movflags',
      '+faststart',
      'a.m4a',
    ])

    expect(
      buildExtractAudioArgs({
        inputName: 'v.mp4',
        outputName: 'a.wav',
        format: 'wav',
      }),
    ).toEqual(['-i', 'v.mp4', '-vn', '-c:a', 'pcm_s16le', 'a.wav'])
  })

  it('builds even-dimension video scale filters', () => {
    expect(buildVideoScaleFilter('original')).toBe('scale=trunc(iw/2)*2:trunc(ih/2)*2')
    expect(buildVideoScaleFilter('1080')).toBe(
      "scale=-2:'min(ih,1080)',scale=trunc(iw/2)*2:trunc(ih/2)*2",
    )
    expect(buildVideoScaleFilter('720')).toBe(
      "scale=-2:'min(ih,720)',scale=trunc(iw/2)*2:trunc(ih/2)*2",
    )
    expect(buildVideoScaleFilter('480')).toBe(
      "scale=-2:'min(ih,480)',scale=trunc(iw/2)*2:trunc(ih/2)*2",
    )
  })

  it('calculates target video bitrates and handles floor/mute/invalid inputs', () => {
    const normal = calculateTargetVideoBitrateKbps({
      targetSizeMB: 10,
      durationSec: 60,
    })
    // 10 * 1024 * 1024 * 8 * 0.94 / 60000 ≈ 1314.22 kbps -> audio 128 -> video 1186
    expect(normal.audioBitrateKbps).toBe(128)
    expect(normal.videoBitrateKbps).toBe(1186)
    expect(normal.isClampedToMin).toBe(false)

    const muted = calculateTargetVideoBitrateKbps({
      targetSizeMB: 10,
      durationSec: 60,
      muteAudio: true,
    })
    expect(muted.audioBitrateKbps).toBe(0)
    expect(muted.videoBitrateKbps).toBe(1314)

    const clamped = calculateTargetVideoBitrateKbps({
      targetSizeMB: 1,
      durationSec: 600,
    })
    expect(clamped.videoBitrateKbps).toBe(150)
    expect(clamped.isClampedToMin).toBe(true)

    expect(() => calculateTargetVideoBitrateKbps({ targetSizeMB: 0, durationSec: 60 })).toThrow()
    expect(() => calculateTargetVideoBitrateKbps({ targetSizeMB: 10, durationSec: 0 })).toThrow()
  })

  it('builds compression arguments for auto preset, target size and mute modes', () => {
    const autoArgs = buildCompressVideoArgs({
      inputName: 'in.mp4',
      outputName: 'out.mp4',
      strategy: 'auto',
      preset: 'balanced',
      maxResolution: '1080',
    })
    expect(autoArgs).toContain('0:a:0?')
    expect(autoArgs).toContain('-crf')
    expect(autoArgs[autoArgs.indexOf('-crf') + 1]).toBe('28')
    expect(autoArgs).toContain('-b:a')
    expect(autoArgs[autoArgs.indexOf('-b:a') + 1]).toBe('128k')

    const targetArgs = buildCompressVideoArgs({
      inputName: 'in.mov',
      outputName: 'out.mp4',
      strategy: 'target-size',
      preset: 'compact',
      maxResolution: '720',
      muteAudio: true,
      targetSizeMB: 10,
      durationSec: 60,
    })
    expect(targetArgs).toContain('-an')
    expect(targetArgs).not.toContain('0:a:0?')
    expect(targetArgs).not.toContain('-c:a')
    expect(targetArgs).toContain('-b:v')
    expect(targetArgs[targetArgs.indexOf('-b:v') + 1]).toBe('1314k')
  })

  it('diagnoses common FFmpeg failure logs cleanly', () => {
    expect(
      diagnoseFFmpegError('extract-audio', ['Output file #0 does not contain any stream']),
    ).toContain('未检测到音频轨道')
    expect(diagnoseFFmpegError('merge', ['moov atom not found / Invalid data found'])).toContain(
      '已损坏',
    )
    expect(diagnoseFFmpegError('compress-video', ['RuntimeError: out of memory'])).toContain(
      '内存不足',
    )
    expect(diagnoseFFmpegError('compress-video', ['unknown warning'])).toContain('视频压缩失败')
  })
})
