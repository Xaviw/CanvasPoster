import { CanvasPoster as CoreCanvasPoster } from './core/CanvasPoster'
import type { PosterTextCommonOptions } from './types/elements'

export { revokeCanvasImageUrl, saveCanvasAsImage } from './export/saveCanvasAsImage'
export { createBrowserAdapter } from './platform/browser'
export type * from './export/saveCanvasAsImage'
export type * from './types/canvas'
export type * from './types/elements'
export type * from './types/options'
export type * from './types/platform'

/** Web 入口将 Canvas 与点击事件默认收窄为浏览器原生类型。 */
export class CanvasPoster extends CoreCanvasPoster<HTMLCanvasElement, MouseEvent> {
  override async measure(content: PosterTextCommonOptions): Promise<TextMetrics> {
    return super.measure(content) as Promise<TextMetrics>
  }
}
