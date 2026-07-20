import { Image, createCanvas } from '@napi-rs/canvas'
import type { Buffer } from 'node:buffer'
import type { CanvasImageLike, CanvasLike } from '../types/canvas'
import type { DrawingPlatformAdapter } from '../types/platform'

export interface NodeCanvas extends CanvasLike {
  encode: (format: 'png') => Promise<Buffer>
}

export const nodeDrawingAdapter: DrawingPlatformAdapter<NodeCanvas> = {
  resolveCanvas(input) {
    if (typeof input === 'string')
      throw new TypeError('Node.js CanvasPoster 需要 Canvas 节点')
    return { node: input, width: input.width, height: input.height, dpr: 1 }
  },
  createImage() {
    return new Image() as unknown as CanvasImageLike
  },
  loadFont: async () => undefined,
}

export function createNodeCanvas(width: number, height: number): NodeCanvas {
  return createCanvas(width, height) as unknown as NodeCanvas
}

export function encodeNodeCanvas(canvas: NodeCanvas): Promise<Buffer> {
  return canvas.encode('png')
}
