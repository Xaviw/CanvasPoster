export interface CanvasGradientLike {
  addColorStop: (offset: number, color: string) => void
}

export interface CanvasPatternLike {
  setTransform: (...args: any[]) => void
}

/** Canvas 颜色、渐变或图案。使用结构类型以避免小程序项目被迫引入 DOM 声明。 */
export type CanvasPaint = string | CanvasGradientLike | CanvasPatternLike

export interface TextMetricsLike {
  width: number
  actualBoundingBoxAscent?: number
  actualBoundingBoxDescent?: number
  fontBoundingBoxAscent?: number
  fontBoundingBoxDescent?: number
}

export interface CanvasContextLike {
  fillStyle: CanvasPaint
  strokeStyle: CanvasPaint
  globalAlpha: number
  lineWidth: number
  lineCap: 'butt' | 'round' | 'square'
  lineJoin: 'round' | 'bevel' | 'miter'
  lineDashOffset: number
  miterLimit: number
  shadowBlur: number
  shadowColor: string
  shadowOffsetX: number
  shadowOffsetY: number
  textBaseline: CanvasTextBaselineLike
  font: string
  filter?: string
  letterSpacing?: string
  wordSpacing?: string
  save: () => void
  restore: () => void
  scale: (x: number, y: number) => void
  translate: (x: number, y: number) => void
  rotate: (angle: number) => void
  beginPath: () => void
  closePath: () => void
  moveTo: (x: number, y: number) => void
  lineTo: (x: number, y: number) => void
  quadraticCurveTo?: (cpx: number, cpy: number, x: number, y: number) => void
  bezierCurveTo?: (cp1x: number, cp1y: number, cp2x: number, cp2y: number, x: number, y: number) => void
  arcTo: (x1: number, y1: number, x2: number, y2: number, radius: number) => void
  clip: () => void
  fill: () => void
  stroke: () => void
  fillRect: (x: number, y: number, width: number, height: number) => void
  strokeRect: (x: number, y: number, width: number, height: number) => void
  clearRect: (x: number, y: number, width: number, height: number) => void
  setLineDash: (segments: number[]) => void
  drawImage: (image: any, ...args: number[]) => void
  fillText: (text: string, x: number, y: number) => void
  strokeText: (text: string, x: number, y: number) => void
  measureText: (text: string) => TextMetricsLike
}

export type CanvasTextBaselineLike = 'alphabetic' | 'bottom' | 'hanging' | 'ideographic' | 'middle' | 'top'

export interface CanvasImageLike {
  width: number
  height: number
  src: string
  onload: ((...args: any[]) => void) | null
  onerror: ((...args: any[]) => void) | null
}

export interface CanvasLike {
  width: number
  height: number
  style?: {
    width?: string
    height?: string
  }
  clientWidth?: number
  clientHeight?: number
  getContext: (contextId: '2d') => CanvasContextLike | null
  createImage?: () => CanvasImageLike
  getBoundingClientRect?: () => { width: number, height: number }
  addEventListener?: (type: string, listener: (event: any) => void) => void
  removeEventListener?: (type: string, listener: (event: any) => void) => void
  toBlob?: (callback: (blob: BlobLike | null) => void, type?: string, quality?: number) => void
  toDataURL?: (type?: string, quality?: number) => string
}

export interface BlobLike {
  readonly size: number
  readonly type: string
}

export interface ElementBox {
  x: number
  y: number
  width: number
  height: number
}

export interface PosterPointerEvent {
  offsetX: number
  offsetY: number
}

/** @deprecated 推荐使用语义更明确的 CanvasLike。 */
export type Canvas = CanvasLike

/** @deprecated 推荐使用语义更明确的 CanvasContextLike。 */
export type CanvasContext = CanvasContextLike
