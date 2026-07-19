import type { CanvasLike } from '../types/canvas'
import type { CanvasPlatformAdapter, ResolvedCanvas } from '../types/platform'
import { positiveNumber } from '../utils/value'

export function createBrowserAdapter<TCanvas extends CanvasLike = CanvasLike>(): CanvasPlatformAdapter<TCanvas> {
  return {
    kind: 'web',
    platform: undefined,
    selectCanvas(selector): ResolvedCanvas<TCanvas> {
      const documentObject = globalThis.document
      const node = documentObject?.querySelector(selector) as TCanvas | null
      if (!node)
        throw new Error(`未获取到 ${selector} 节点`)
      const size = getCanvasDisplaySize(node)
      return { node, ...size }
    },
    getPixelRatio() {
      return positiveNumber(globalThis.devicePixelRatio) ?? 1
    },
    createImage() {
      const ImageConstructor = globalThis.Image
      if (!ImageConstructor)
        throw new Error('当前浏览器不支持 Image 构造器')
      return new ImageConstructor()
    },
    async loadFont(family, source) {
      if (!globalThis.FontFace || !globalThis.document?.fonts)
        return
      const font = new FontFace(family, `url("${source}")`)
      globalThis.document.fonts.add(font)
      await font.load()
    },
  }
}

export function getCanvasDisplaySize(canvas: CanvasLike): { width: number, height: number } {
  const rectangle = canvas.getBoundingClientRect?.()
  const width = positiveNumber(canvas.clientWidth)
    ?? positiveNumber(rectangle?.width)
    ?? parsePixelSize(canvas.style?.width)
    ?? positiveNumber(canvas.width)
  const height = positiveNumber(canvas.clientHeight)
    ?? positiveNumber(rectangle?.height)
    ?? parsePixelSize(canvas.style?.height)
    ?? positiveNumber(canvas.height)
  return { width: width ?? 0, height: height ?? 0 }
}

function parsePixelSize(value: string | undefined): number | undefined {
  if (!value || !/^\s*\d+(?:\.\d+)?px\s*$/i.test(value))
    return undefined
  return positiveNumber(value)
}
