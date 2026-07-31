import type { CanvasLike } from '../types/canvas'
import type { ExportPlatformAdapter } from '../types/platform'
import { isFiniteNumber } from '../utils/value'

export interface SaveCanvasAsImageOptions<TCanvas extends CanvasLike = CanvasLike> {
  /** MIME 类型；小程序仅区分 image/jpeg 与 png。 */
  type?: string
  quality?: number
  fileName?: string
  exportAdapter: ExportPlatformAdapter<TCanvas>
  /** Web 是否触发下载，小程序是否保存到相册。默认 true。 */
  save?: boolean
  /** Web Blob URL 的回收延时。设为 false 时由调用方自行回收。默认 100ms。 */
  revokeDelay?: number | false
}

/** 导出 Canvas，并保持旧版“Web 下载、小程序保存相册”的默认行为。 */
export async function saveCanvasAsImage<TCanvas extends CanvasLike>(
  canvas: TCanvas,
  rawOptions: SaveCanvasAsImageOptions<TCanvas>,
): Promise<string> {
  if (!rawOptions?.exportAdapter)
    throw new TypeError('saveCanvasAsImage 需要 exportAdapter')
  const type = normalizeMimeType(rawOptions.type)
  const quality = isFiniteNumber(rawOptions.quality) && rawOptions.quality > 0 && rawOptions.quality <= 1
    ? rawOptions.quality
    : 1
  const save = rawOptions.save ?? true
  const revokeDelay = rawOptions.revokeDelay === false
    ? false
    : isFiniteNumber(rawOptions.revokeDelay) && rawOptions.revokeDelay >= 0 ? rawOptions.revokeDelay : 100
  return rawOptions.exportAdapter.exportCanvas(canvas, {
    type,
    quality,
    fileName: rawOptions.fileName,
    save,
    revokeDelay,
  })
}

function normalizeMimeType(type: unknown): string {
  return typeof type === 'string' && type.startsWith('image/') ? type : 'image/png'
}
