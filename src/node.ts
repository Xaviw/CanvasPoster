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
  type?: 'image/png' | 'image/jpeg'
  quality?: number
}

export function createCanvas(width: number, height: number): NodeCanvas {
  return createNodeCanvas(width, height)
}

export async function exportCanvas(canvas: NodeCanvas, options: NodeExportOptions = {}): Promise<Buffer> {
  const type = options.type ?? 'image/png'
  if (type === 'image/png')
    return encodeNodeCanvas(canvas, 'png')
  if (type !== 'image/jpeg')
    throw new TypeError(`不支持的导出格式：${String(type)}`)
  const quality = options.quality ?? 1
  if (typeof quality !== 'number' || !Number.isFinite(quality) || quality <= 0 || quality > 1)
    throw new TypeError('JPEG quality 必须大于 0 且小于等于 1')
  return encodeNodeCanvas(canvas, 'jpeg', quality * 100)
}

export class CanvasPoster<
  TElements extends ElementHandlers<NodeCanvas> = {},
> extends CoreCanvasPoster<NodeCanvas, PosterPointerEvent, TElements> {
  constructor(options: NodePosterOptions<TElements>) {
    super({ ...options, drawingAdapter: nodeDrawingAdapter })
  }

  override clickHandler(_event: PosterPointerEvent): void {
    // Node.js 服务端没有点击事件系统。
  }
}
