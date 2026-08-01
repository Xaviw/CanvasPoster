import { CanvasPoster, createMiniProgramDrawingAdapter } from '../../dist/miniprogram.js'
import type {
  MiniProgramApiLike,
  MiniProgramCanvas,
  MiniProgramPosterOptions,
  MiniProgramPointerEvent,
  ElementHandler,
  PosterElementOptions,
  PosterEllipse,
  PosterRect,
} from '../../dist/miniprogram.js'

declare const canvas: MiniProgramCanvas
declare const api: MiniProgramApiLike

const drawingAdapter = createMiniProgramDrawingAdapter(api, 'alipay')
const options: MiniProgramPosterOptions<MiniProgramCanvas> = { node: canvas, drawingAdapter }
const poster = new CanvasPoster(options)
const element: PosterRect<MiniProgramPointerEvent, MiniProgramCanvas> = {
  type: 'rect',
  width: ({ parentWidth, intrinsicWidth }) => parentWidth / 2 + intrinsicWidth,
  onClick(event, options) {
    void event.detail
    void this.type
    options.node.createImage?.()
  },
}
const ellipse: PosterEllipse<MiniProgramPointerEvent, MiniProgramCanvas> = {
  type: 'ellipse',
  width: 80,
  height: 40,
  backgroundColor: '#fff',
}

void poster.draw([element, ellipse])

interface BadgeElement extends PosterElementOptions<MiniProgramPointerEvent, MiniProgramCanvas> {
  type: 'badge'
  color: string
}

const badgeHandler: ElementHandler<BadgeElement, MiniProgramCanvas> = (config, _parent, instance) => ({
  box: { x: 0, y: 0, width: 20, height: 10 },
  render: () => {
    instance.ctx.fillStyle = config.color
    instance.ctx.fillRect(0, 0, 20, 10)
  },
})
const extensiblePoster = new CanvasPoster({ node: canvas, drawingAdapter, elements: { badge: badgeHandler } })
void extensiblePoster.draw([{ type: 'badge', color: '#0af' }])
// @ts-expect-error 小程序实例没有注册 missing 元素
void extensiblePoster.draw([{ type: 'missing' }])
