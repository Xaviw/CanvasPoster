import { CanvasPoster as CoreCanvasPoster } from './core/CanvasPoster'
import { saveCanvasAsImage as saveCanvasWithAdapter } from './export/saveCanvasAsImage'
import type { SaveCanvasAsImageOptions } from './export/saveCanvasAsImage'
import type { CanvasLike, PosterPointerEvent } from './types/canvas'
import type { ElementHandlers } from './types/elements'
import type { PosterOptions } from './types/options'
import type { DrawingPlatformAdapter, ExportPlatformAdapter } from './types/platform'
import { createMiniProgramDrawingAdapter, createMiniProgramExportAdapter, detectMiniProgramRuntime } from './platform/miniprogram'

export { createMiniProgramDrawingAdapter, createMiniProgramExportAdapter, detectMiniProgramRuntime } from './platform/miniprogram'
export { layoutElement } from './layout/index'
export type * from './export/saveCanvasAsImage'
export type * from './types/canvas'
export type * from './types/elements'
export type * from './types/options'
export type * from './types/platform'
export type { ElementLayout, LayoutConstraints, Measurement, PositionInput } from './layout/index'

export interface MiniProgramCanvas extends CanvasLike {}

export interface MiniProgramPointerEvent extends PosterPointerEvent {
  detail?: Record<string, unknown>
  touches?: unknown[]
  changedTouches?: unknown[]
}

export type MiniProgramPosterOptions<
  TCanvas extends MiniProgramCanvas = MiniProgramCanvas,
  TElements extends ElementHandlers<TCanvas> = {},
> = Omit<PosterOptions<TCanvas, TElements>, 'drawingAdapter'> & {
  drawingAdapter?: DrawingPlatformAdapter<TCanvas>
}

export type MiniProgramSaveCanvasAsImageOptions<TCanvas extends MiniProgramCanvas = MiniProgramCanvas> = Omit<SaveCanvasAsImageOptions<TCanvas>, 'exportAdapter'> & {
  exportAdapter?: ExportPlatformAdapter<TCanvas>
}

export function saveCanvasAsImage<TCanvas extends MiniProgramCanvas>(
  canvas: TCanvas,
  options: MiniProgramSaveCanvasAsImageOptions<TCanvas> = {},
): Promise<string> {
  const runtime = options.exportAdapter ? undefined : detectMiniProgramRuntime()
  if (!options.exportAdapter && !runtime)
    return Promise.reject(new Error('未检测到小程序宿主，请显式配置 exportAdapter'))
  return saveCanvasWithAdapter(canvas, {
    ...options,
    exportAdapter: options.exportAdapter ?? createMiniProgramExportAdapter<TCanvas>(runtime!.api, runtime!.platform),
  })
}

function withDefaultDrawingAdapter<
  TCanvas extends MiniProgramCanvas,
  TElements extends ElementHandlers<TCanvas>,
>(
  options: MiniProgramPosterOptions<TCanvas, TElements>,
): PosterOptions<TCanvas, TElements> {
  if (!options || typeof options !== 'object')
    return options as PosterOptions<TCanvas, TElements>
  const runtime = options.drawingAdapter ? undefined : detectMiniProgramRuntime()
  if (!options.drawingAdapter && !runtime)
    throw new Error('未检测到小程序宿主，请显式配置 drawingAdapter')
  return {
    ...options,
    drawingAdapter: options.drawingAdapter ?? createMiniProgramDrawingAdapter<TCanvas>(runtime!.api, runtime!.platform),
  }
}

/** 小程序入口不引用任何具体厂商的全局命名空间。 */
export class CanvasPoster<
  TCanvas extends MiniProgramCanvas = MiniProgramCanvas,
  TEvent extends MiniProgramPointerEvent = MiniProgramPointerEvent,
  TElements extends ElementHandlers<TCanvas> = {},
> extends CoreCanvasPoster<TCanvas, TEvent, TElements> {
  constructor(options: MiniProgramPosterOptions<TCanvas, TElements>, componentThis?: unknown) {
    super(withDefaultDrawingAdapter(options), componentThis)
  }
}
