import { CanvasPoster, saveCanvasAsImage } from '../../dist/index.js'
import type {
  CanvasImageLike,
  CanvasLike,
  DrawingPlatformAdapter,
  ExportPlatformAdapter,
  ElementHandler,
  PosterEllipse,
  PosterImage,
  PosterElementOptions,
  PosterOptions,
} from '../../dist/index.js'

declare const canvas: CanvasLike
declare const image: CanvasImageLike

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

void poster.draw([imageElement, ellipse])
void saveCanvasAsImage(canvas, { exportAdapter, save: false })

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
