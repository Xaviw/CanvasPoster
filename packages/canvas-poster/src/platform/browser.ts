import type { CanvasLike } from '../types/canvas'
import type { DrawingPlatformAdapter, ExportPlatformAdapter } from '../types/platform'
import { positiveNumber } from '../utils/value'

export function createBrowserDrawingAdapter<TCanvas extends CanvasLike = CanvasLike>(): DrawingPlatformAdapter<TCanvas> {
  return {
    resolveCanvas(input) {
      const node = typeof input === 'string'
        ? globalThis.document?.querySelector(input) as TCanvas | null
        : input
      if (!node)
        throw new Error(`未获取到 ${input} 节点`)
      return {
        node,
        ...getCanvasDisplaySize(node),
        dpr: positiveNumber(globalThis.devicePixelRatio) ?? 1,
      }
    },
    createImage() {
      const ImageConstructor = globalThis.Image
      if (!ImageConstructor)
        throw new Error('当前浏览器不支持 Image 构造器')
      return new ImageConstructor()
    },
    async loadFont(family, source) {
      if (!globalThis.FontFace || !globalThis.document?.fonts)
        return
      const font = new FontFace(family, `url("${source}")`)
      globalThis.document.fonts.add(font)
      await font.load()
    },
  }
}

export function createBrowserExportAdapter<TCanvas extends CanvasLike = CanvasLike>(): ExportPlatformAdapter<TCanvas> {
  return {
    async exportCanvas(canvas, options) {
      const url = await exportBrowserCanvas(canvas, options.type, options.quality)
      if (options.save)
        triggerDownload(url, options.fileName)
      if (url.startsWith('blob:') && options.revokeDelay !== false)
        globalThis.setTimeout(() => globalThis.URL?.revokeObjectURL(url), options.revokeDelay)
      return url
    },
  }
}

export function getCanvasDisplaySize(canvas: CanvasLike): { width: number, height: number } {
  const rectangle = canvas.getBoundingClientRect?.()
  const width = positiveNumber(canvas.clientWidth)
    ?? positiveNumber(rectangle?.width)
    ?? parsePixelSize(canvas.style?.width)
    ?? positiveNumber(canvas.width)
  const height = positiveNumber(canvas.clientHeight)
    ?? positiveNumber(rectangle?.height)
    ?? parsePixelSize(canvas.style?.height)
    ?? positiveNumber(canvas.height)
  return { width: width ?? 0, height: height ?? 0 }
}

function parsePixelSize(value: string | undefined): number | undefined {
  if (!value || !/^\s*\d+(?:\.\d+)?px\s*$/i.test(value))
    return undefined
  return positiveNumber(value)
}

function exportBrowserCanvas(canvas: CanvasLike, type: string, quality: number): Promise<string> {
  if (canvas.toBlob && globalThis.URL?.createObjectURL) {
    return new Promise((resolve, reject) => {
      canvas.toBlob?.((blob) => {
        if (!blob)
          reject(new Error('Canvas 导出失败'))
        else
          resolve(globalThis.URL.createObjectURL(blob as Blob))
      }, type, quality)
    })
  }
  if (canvas.toDataURL)
    return Promise.resolve(canvas.toDataURL(type, quality))
  return Promise.reject(new Error('当前 Canvas 不支持图片导出'))
}

function triggerDownload(url: string, fileName?: string): void {
  const anchor = globalThis.document?.createElement('a')
  if (!anchor)
    return
  anchor.download = typeof fileName === 'string' && fileName ? fileName : `${Date.now()}`
  anchor.href = url
  anchor.click()
}

export function revokeCanvasImageUrl(url: string): void {
  if (url.startsWith('blob:'))
    globalThis.URL?.revokeObjectURL(url)
}
