import html2canvas from 'html2canvas'

export interface ExportImageOptions {
  backgroundColor?: string
  scale?: number
  allowTaint?: boolean
  ignoreNoExport?: boolean
  onClone?: (clonedDoc: Document, sourceElement: HTMLElement) => void
  onBeforeCapture?: (element: HTMLElement) => (() => void) | void
}

/**
 * 将指定 DOM 元素渲染为 PNG 并触发下载
 */
export async function exportElementAsPng(
  element: HTMLElement,
  filename: string,
  options: ExportImageOptions = {}
): Promise<void> {
  const {
    backgroundColor = '#18181c',
    scale = 2,
    allowTaint = false,
    ignoreNoExport = true,
    onClone,
    onBeforeCapture,
  } = options

  const restoreStyles = onBeforeCapture?.(element)

  try {
    const canvas = await html2canvas(element, {
      backgroundColor,
      scale,
      useCORS: true,
      logging: false,
      allowTaint,
      ignoreElements: ignoreNoExport
        ? (el: Element) => el.classList.contains('no-export')
        : undefined,
      onclone: onClone ? (clonedDoc) => onClone(clonedDoc, element) : undefined,
    })

    const link = document.createElement('a')
    link.download = filename
    link.href = canvas.toDataURL('image/png')
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  } finally {
    restoreStyles?.()
  }
}
