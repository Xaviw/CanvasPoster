import { CanvasPoster as CoreCanvasPoster } from './core/CanvasPoster'
import type { CanvasLike, PosterPointerEvent } from './types/canvas'

export { revokeCanvasImageUrl, saveCanvasAsImage } from './export/saveCanvasAsImage'
export { createMiniProgramAdapter, detectMiniProgramRuntime } from './platform/miniprogram'
export type * from './export/saveCanvasAsImage'
export type * from './types/canvas'
export type * from './types/elements'
export type * from './types/options'
export type * from './types/platform'

export interface MiniProgramCanvas extends CanvasLike {}

export interface MiniProgramPointerEvent extends PosterPointerEvent {
  detail?: Record<string, unknown>
  touches?: unknown[]
  changedTouches?: unknown[]
}

/** 小程序入口不引用任何具体厂商的全局命名空间。 */
export class CanvasPoster<
  TCanvas extends MiniProgramCanvas = MiniProgramCanvas,
  TEvent extends MiniProgramPointerEvent = MiniProgramPointerEvent,
> extends CoreCanvasPoster<TCanvas, TEvent> {}
