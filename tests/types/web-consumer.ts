import { CanvasPoster } from '../../dist/web.js'
import type { CanvasPaint, PosterText } from '../../dist/web.js'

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

// @ts-expect-error 普通对象不是 CanvasGradient 或 CanvasPattern
const invalidPaint: CanvasPaint = {}
const gradientPaint: CanvasPaint = gradient
const patternPaint: CanvasPaint = pattern

const metrics: Promise<TextMetrics> = poster.measure({ content: 'Canvas Poster' })
void poster.draw([text])
void metrics
void invalidPaint
void gradientPaint
void patternPaint
