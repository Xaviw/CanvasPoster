import { CanvasPoster, saveCanvasAsImage } from '../../dist/index.js'
import type {
  CanvasImageLike,
  CanvasContextLike,
  CanvasLike,
  DrawingPlatformAdapter,
  ExportPlatformAdapter,
  ElementHandler,
  PosterEllipse,
  PosterCurve,
  PosterImage,
  PosterElementOptions,
  PosterOptions,
} from '../../dist/index.js'

declare const canvas: CanvasLike
declare const image: CanvasImageLike
declare const legacyContext: Omit<CanvasContextLike, 'quadraticCurveTo' | 'bezierCurveTo'>
const compatibleContext: CanvasContextLike = legacyContext

const drawingAdapter: DrawingPlatformAdapter = {
  resolveCanvas: () => ({ node: canvas, width: 300, height: 150, dpr: 2 }),
  createImage: () => image,
  loadFont: async () => undefined,
}
const exportAdapter: ExportPlatformAdapter = {
  exportCanvas: async () => 'custom://poster.png',
}
const options: PosterOptions = { node: canvas, drawingAdapter }
const poster = new CanvasPoster(options)
const imageElement: PosterImage = {
  type: 'image',
  src: '/poster.png',
  width: ({ parentWidth, intrinsicWidth }) => Math.min(parentWidth, intrinsicWidth),
}
const ellipse: PosterEllipse = { type: 'ellipse', width: 80, height: 40, backgroundColor: '#fff' }
const curve: PosterCurve = {
  type: 'curve',
  start: [({ parentWidth }) => parentWidth / 10, 40],
  segments: [
    { type: 'quadratic', control: [80, 10], end: [120, 40] },
    { type: 'cubic', control1: [150, 80], control2: [180, 0], end: [220, 40] },
  ],
}

void poster.draw([imageElement, ellipse, curve])
void saveCanvasAsImage(canvas, { exportAdapter, save: false })
void compatibleContext

interface BadgeElement extends PosterElementOptions {
  type: 'badge'
  color: string
}

const badgeHandler: ElementHandler<BadgeElement> = (config, _parent, options) => ({
  box: { x: 0, y: 0, width: 20, height: 10 },
  render: () => {
    options.ctx.fillStyle = config.color
    options.ctx.fillRect(0, 0, 20, 10)
  },
})
const extensiblePoster = new CanvasPoster({
  node: canvas,
  drawingAdapter,
  elements: { badge: badgeHandler },
})

void extensiblePoster.draw([{ type: 'badge', color: '#0af' }])
// @ts-expect-error 当前实例没有注册 missing 元素
void extensiblePoster.draw([{ type: 'missing' }])

// @ts-expect-error 注册键必须与配置 type 一致
new CanvasPoster({ node: canvas, drawingAdapter, elements: { marker: badgeHandler } })
// @ts-expect-error 自定义元素不得覆盖内置类型
new CanvasPoster({ node: canvas, drawingAdapter, elements: { rect: badgeHandler } })
// @ts-expect-error ellipse 已是内置元素类型
new CanvasPoster({ node: canvas, drawingAdapter, elements: { ellipse: badgeHandler } })
// @ts-expect-error curve 已是内置元素类型
new CanvasPoster({ node: canvas, drawingAdapter, elements: { curve: badgeHandler } })

const invalidQuadratic: PosterCurve = {
  type: 'curve',
  start: [0, 0],
  // @ts-expect-error quadratic 段必须提供 control
  segments: [{ type: 'quadratic', end: [10, 10] }],
}
const invalidCubic: PosterCurve = {
  type: 'curve',
  start: [0, 0],
  // @ts-expect-error cubic 段必须提供 control2
  segments: [{ type: 'cubic', control1: [2, 2], end: [10, 10] }],
}
const invalidSegment: PosterCurve = {
  type: 'curve',
  start: [0, 0],
  // @ts-expect-error 不支持未知曲线段类型
  segments: [{ type: 'arc', end: [10, 10] }],
}
void invalidQuadratic
void invalidCubic
void invalidSegment
