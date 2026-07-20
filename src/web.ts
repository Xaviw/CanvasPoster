import { CanvasPoster as CoreCanvasPoster } from './core/CanvasPoster'
import { saveCanvasAsImage as saveCanvasWithAdapter } from './export/saveCanvasAsImage'
import type { SaveCanvasAsImageOptions } from './export/saveCanvasAsImage'
import { createBrowserDrawingAdapter, createBrowserExportAdapter } from './platform/browser'
import type { ElementHandlers, PosterTextCommonOptions } from './types/elements'
import type { DrawingPlatformAdapter, ExportPlatformAdapter } from './types/platform'
import type { PosterOptions } from './types/options'

export { createBrowserDrawingAdapter, createBrowserExportAdapter, revokeCanvasImageUrl } from './platform/browser'
export { layoutElement } from './layout/index'
export type * from './export/saveCanvasAsImage'
export type * from './types/canvas'
export type * from './types/elements'
export type * from './types/options'
export type * from './types/platform'
export type { ElementLayout, LayoutConstraints, Measurement, PositionInput } from './layout/index'

export type WebPosterOptions<TElements extends ElementHandlers<HTMLCanvasElement> = {}> = Omit<PosterOptions<HTMLCanvasElement, TElements>, 'drawingAdapter'> & {
  drawingAdapter?: DrawingPlatformAdapter<HTMLCanvasElement>
}

export type WebSaveCanvasAsImageOptions = Omit<SaveCanvasAsImageOptions<HTMLCanvasElement>, 'exportAdapter'> & {
  exportAdapter?: ExportPlatformAdapter<HTMLCanvasElement>
}

export function saveCanvasAsImage(
  canvas: HTMLCanvasElement,
  options: WebSaveCanvasAsImageOptions = {},
): Promise<string> {
  return saveCanvasWithAdapter(canvas, {
    ...options,
    exportAdapter: options.exportAdapter ?? createBrowserExportAdapter<HTMLCanvasElement>(),
  })
}

function withDefaultDrawingAdapter<TElements extends ElementHandlers<HTMLCanvasElement>>(
  options: WebPosterOptions<TElements>,
): PosterOptions<HTMLCanvasElement, TElements> {
  if (!options || typeof options !== 'object')
    return options as PosterOptions<HTMLCanvasElement, TElements>
  return {
    ...options,
    drawingAdapter: options.drawingAdapter ?? createBrowserDrawingAdapter<HTMLCanvasElement>(),
  }
}

/** Web 入口将 Canvas 与点击事件默认收窄为浏览器原生类型。 */
export class CanvasPoster<
  TElements extends ElementHandlers<HTMLCanvasElement> = {},
> extends CoreCanvasPoster<HTMLCanvasElement, MouseEvent, TElements> {
  constructor(options: WebPosterOptions<TElements>) {
    super(withDefaultDrawingAdapter(options))
  }

  override async measure(content: PosterTextCommonOptions): Promise<TextMetrics> {
    return super.measure(content) as Promise<TextMetrics>
  }
}
