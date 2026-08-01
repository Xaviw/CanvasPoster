import { vi } from 'vitest'
import type { CanvasContextLike, CanvasImageLike, CanvasLike, CanvasPaint, CanvasTextBaselineLike, TextMetricsLike } from '../../src/types/canvas'
import type { DrawingPlatformAdapter } from '../../src/types/platform'

export class MockCanvasContext implements CanvasContextLike {
  fillStyle: CanvasPaint = '#000'
  strokeStyle: CanvasPaint = '#000'
  globalAlpha = 1
  lineWidth = 1
  lineCap = 'butt' as const
  lineJoin = 'miter' as const
  lineDashOffset = 0
  miterLimit = 10
  shadowBlur = 0
  shadowColor = 'rgba(0,0,0,0)'
  shadowOffsetX = 0
  shadowOffsetY = 0
  textBaseline: CanvasTextBaselineLike = 'alphabetic'
  font = 'normal 400 16px sans-serif'
  filter = 'none'
  letterSpacing = '0px'
  wordSpacing = '0px'
  save = vi.fn()
  restore = vi.fn()
  scale = vi.fn()
  translate = vi.fn()
  rotate = vi.fn()
  beginPath = vi.fn()
  closePath = vi.fn()
  moveTo = vi.fn()
  lineTo = vi.fn()
  quadraticCurveTo = vi.fn()
  bezierCurveTo = vi.fn()
  arcTo = vi.fn()
  clip = vi.fn()
  fill = vi.fn()
  stroke = vi.fn()
  fillRect = vi.fn()
  strokeRect = vi.fn()
  clearRect = vi.fn()
  setLineDash = vi.fn()
  drawImage = vi.fn()
  fillText = vi.fn()
  strokeText = vi.fn()
  measureText = vi.fn((text: string): TextMetricsLike => ({
    width: Array.from(text).length * 10,
    fontBoundingBoxAscent: 8,
    fontBoundingBoxDescent: 2,
  }))
}

export class MockCanvas implements CanvasLike {
  width = 300
  height = 150
  style = { width: '300px', height: '150px' }
  clientWidth = 300
  clientHeight = 150
  readonly context = new MockCanvasContext()
  readonly listeners = new Map<string, Set<(event: any) => void>>()
  readonly clickedDownloads: Array<{ href: string, download: string }> = []
  getContext = vi.fn((_contextId: '2d') => this.context)
  getBoundingClientRect = vi.fn(() => ({ width: this.clientWidth, height: this.clientHeight }))
  addEventListener = vi.fn((type: string, listener: (event: any) => void) => {
    const listeners = this.listeners.get(type) ?? new Set()
    listeners.add(listener)
    this.listeners.set(type, listeners)
  })
  removeEventListener = vi.fn((type: string, listener: (event: any) => void) => {
    this.listeners.get(type)?.delete(listener)
  })
  createImage = vi.fn(() => new MockImage())
  toDataURL: CanvasLike['toDataURL'] = vi.fn(() => 'data:image/png;base64,mock')
  toBlob: CanvasLike['toBlob'] = undefined

  click(offsetX: number, offsetY: number): void {
    for (const listener of this.listeners.get('click') ?? [])
      listener({ offsetX, offsetY })
  }
}

export class MockImage implements CanvasImageLike {
  width = 200
  height = 100
  onload: ((...args: any[]) => void) | null = null
  onerror: ((...args: any[]) => void) | null = null
  private source = ''

  set src(value: string) {
    this.source = value
    queueMicrotask(() => this.onload?.())
  }

  get src(): string {
    return this.source
  }
}

export function createMockDrawingAdapter(canvas: MockCanvas): DrawingPlatformAdapter<MockCanvas> {
  return {
    resolveCanvas: () => ({
      node: canvas,
      width: canvas.clientWidth || canvas.width,
      height: canvas.clientHeight || canvas.height,
      dpr: 1,
    }),
    createImage: node => node.createImage(),
    loadFont: async () => undefined,
  }
}

export function rect(overrides: Record<string, unknown> = {}) {
  return {
    type: 'rect' as const,
    width: 100,
    height: 50,
    backgroundColor: '#fff',
    ...overrides,
  }
}
