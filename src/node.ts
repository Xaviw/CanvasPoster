import type { Buffer } from 'node:buffer'
import { CanvasPoster as CoreCanvasPoster } from './core/CanvasPoster'
import { createNodeCanvas, encodeNodeCanvas, nodeDrawingAdapter } from './platform/node'
import type { NodeCanvas } from './platform/node'
import type { PosterPointerEvent } from './types/canvas'
import type { ElementHandlers } from './types/elements'
import type { PosterOptions } from './types/options'

export type { NodeCanvas } from './platform/node'

export type NodePosterOptions<TElements extends ElementHandlers<NodeCanvas> = {}> = Omit<
  PosterOptions<NodeCanvas, TElements>,
  'drawingAdapter' | 'node'
> & {
  node: NodeCanvas
}

export interface NodeExportOptions {
  type?: 'image/png'
}

export function createCanvas(width: number, height: number): NodeCanvas {
  return createNodeCanvas(width, height)
}

export function exportCanvas(canvas: NodeCanvas, _options: NodeExportOptions = {}): Promise<Buffer> {
  return encodeNodeCanvas(canvas)
}

export class CanvasPoster<
  TElements extends ElementHandlers<NodeCanvas> = {},
> extends CoreCanvasPoster<NodeCanvas, PosterPointerEvent, TElements> {
  constructor(options: NodePosterOptions<TElements>) {
    super({ ...options, drawingAdapter: nodeDrawingAdapter })
  }
}
