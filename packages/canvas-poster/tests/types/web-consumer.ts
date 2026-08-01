import { CanvasPoster, layoutElement } from '../../dist/web.js'
import type { CanvasPaint, ElementHandler, PosterCurve, PosterElementOptions, PosterEllipse, PosterPositionOptions, PosterRect, PosterText } from '../../dist/web.js'

declare const canvas: HTMLCanvasElement
declare const gradient: CanvasGradient
declare const pattern: CanvasPattern

const poster = new CanvasPoster({ node: canvas })
const text: PosterText<MouseEvent, HTMLCanvasElement> = {
  type: 'text',
  content: 'Canvas Poster',
  onClick(event, options) {
    void event.clientX
    void this.type
    options.node.toDataURL()
  },
}
const rect: PosterRect<MouseEvent, HTMLCanvasElement> = {
  type: 'rect',
  width: ({ parentWidth, intrinsicWidth }) => parentWidth - intrinsicWidth,
  borderRadius: ({ boxWidth, boxHeight }) => Math.min(boxWidth, boxHeight) / 2,
}
const ellipse: PosterEllipse<MouseEvent, HTMLCanvasElement> = {
  type: 'ellipse',
  width: 80,
  height: 40,
  backgroundColor: gradient,
}
const curve: PosterCurve<MouseEvent, HTMLCanvasElement> = {
  type: 'curve',
  start: [0, 40],
  segments: [
    { type: 'quadratic', control: [40, 0], end: [80, 40] },
    { type: 'cubic', control1: [100, 80], control2: [140, 0], end: [160, 40] },
  ],
  onClick(event, options) {
    void event.clientX
    options.node.toDataURL()
  },
}

// @ts-expect-error 普通对象不是 CanvasGradient 或 CanvasPattern
const invalidPaint: CanvasPaint = {}
const gradientPaint: CanvasPaint = gradient
const patternPaint: CanvasPaint = pattern

const metrics: Promise<TextMetrics> = poster.measure({ content: 'Canvas Poster' })
void poster.draw([rect, ellipse, curve, text])
void metrics
void invalidPaint
void gradientPaint
void patternPaint

interface BadgeElement extends PosterElementOptions<MouseEvent, HTMLCanvasElement>, PosterPositionOptions {
  type: 'badge'
  color: string
}

const badgeHandler: ElementHandler<BadgeElement, HTMLCanvasElement> = (config, parent, options) => {
  const layout = layoutElement(config, parent, { width: 0, height: 0 }, () => ({ width: 20, height: 10, data: undefined }))
  return {
    box: layout.box,
    render: () => {
      options.ctx.fillStyle = config.color
      options.ctx.fillRect(layout.box.x, layout.box.y, layout.box.width, layout.box.height)
    },
  }
}
const extensiblePoster = new CanvasPoster({ node: canvas, elements: { badge: badgeHandler } })
void extensiblePoster.draw([{ type: 'badge', color: '#0af' }])
// @ts-expect-error Web 实例没有注册 missing 元素
void extensiblePoster.draw([{ type: 'missing' }])
