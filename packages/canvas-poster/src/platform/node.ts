import { GlobalFonts, Image, createCanvas } from '@napi-rs/canvas'
import { Buffer } from 'node:buffer'
import { resolve } from 'node:path'
import type { CanvasImageLike, CanvasLike } from '../types/canvas'
import type { DrawingPlatformAdapter } from '../types/platform'

export interface NodeCanvas extends CanvasLike {
  encode: {
    (format: 'png'): Promise<Buffer>
    (format: 'jpeg', quality?: number): Promise<Buffer>
  }
}

const registeredFontPaths = new Map<string, string>()

export const nodeDrawingAdapter: DrawingPlatformAdapter<NodeCanvas> = {
  strictResourceLoading: true,
  resolveCanvas(input) {
    if (typeof input === 'string')
      throw new TypeError('Node.js CanvasPoster 需要 Canvas 节点')
    return { node: input, width: input.width, height: input.height, dpr: 1 }
  },
  createImage() {
    return new Image() as unknown as CanvasImageLike
  },
  setImageSource(image, source) {
    (image as unknown as Image).src = source.trimStart().startsWith('<svg')
      ? Buffer.from(source)
      : source
  },
  async loadFont(family, source) {
    if (source.includes('://') || source.startsWith('data:'))
      throw new TypeError('Node.js 字体来源仅支持本地文件路径')
    const normalizedPath = resolve(source)
    const registeredPath = registeredFontPaths.get(family)
    if (registeredPath === normalizedPath)
      return
    if (registeredPath)
      throw new Error(`字体 ${family} 已映射到其他文件`)
    if (!GlobalFonts.registerFromPath(normalizedPath, family))
      throw new Error(`字体 ${family} 注册失败：${normalizedPath}`)
    registeredFontPaths.set(family, normalizedPath)
  },
}

export function createNodeCanvas(width: number, height: number): NodeCanvas {
  return createCanvas(width, height) as unknown as NodeCanvas
}

export function encodeNodeCanvas(canvas: NodeCanvas, format: 'png' | 'jpeg', quality?: number): Promise<Buffer> {
  return format === 'png' ? canvas.encode('png') : canvas.encode('jpeg', quality)
}
