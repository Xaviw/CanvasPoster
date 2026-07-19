import type { CanvasLike } from '../types/canvas'
import type { CanvasPlatformAdapter } from '../types/platform'
import { resolvePlatformAdapter } from '../platform/resolve'
import { isFiniteNumber } from '../utils/value'

export interface SaveCanvasAsImageOptions<TCanvas extends CanvasLike = CanvasLike> {
  /** MIME 类型；小程序仅区分 image/jpeg 与 png。 */
  type?: string
  quality?: number
  fileName?: string
  adapter?: CanvasPlatformAdapter<TCanvas>
  /** Web 是否触发下载，小程序是否保存到相册。默认 true。 */
  save?: boolean
  /** Web Blob URL 的回收延时。设为 false 时由调用方自行回收。默认 100ms。 */
  revokeDelay?: number | false
}

/** 导出 Canvas，并保持旧版“Web 下载、小程序保存相册”的默认行为。 */
export async function saveCanvasAsImage<TCanvas extends CanvasLike>(
  canvas: TCanvas,
  rawOptions: SaveCanvasAsImageOptions<TCanvas> = {},
): Promise<string> {
  const type = normalizeMimeType(rawOptions.type)
  const quality = isFiniteNumber(rawOptions.quality) && rawOptions.quality > 0 && rawOptions.quality <= 1
    ? rawOptions.quality
    : 1
  const save = rawOptions.save ?? true
  const adapter = resolvePlatformAdapter(rawOptions.adapter)

  if (adapter.exportCanvas) {
    const path = await adapter.exportCanvas(canvas, { type, quality })
    if (save) {
      if (!adapter.saveImage)
        throw new Error('当前小程序适配器不支持保存图片到相册')
      await adapter.saveImage(path)
    }
    return path
  }

  const url = await exportBrowserCanvas(canvas, type, quality)
  if (save)
    triggerDownload(url, rawOptions.fileName)
  if (url.startsWith('blob:') && rawOptions.revokeDelay !== false) {
    const delay = isFiniteNumber(rawOptions.revokeDelay) && rawOptions.revokeDelay >= 0 ? rawOptions.revokeDelay : 100
    globalThis.setTimeout(() => globalThis.URL?.revokeObjectURL(url), delay)
  }
  return url
}

function normalizeMimeType(type: unknown): string {
  return typeof type === 'string' && type.startsWith('image/') ? type : 'image/png'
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
  return Promise.reject(new Error('当前 Canvas 不支持图片导出，请配置 CanvasPlatformAdapter.exportCanvas'))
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
