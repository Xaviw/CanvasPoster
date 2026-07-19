import { CanvasPoster, createMiniProgramAdapter } from '../../dist/miniprogram.js'
import type {
  MiniProgramApiLike,
  MiniProgramCanvas,
  MiniProgramPointerEvent,
  PosterOptions,
  PosterRect,
} from '../../dist/miniprogram.js'

declare const canvas: MiniProgramCanvas
declare const api: MiniProgramApiLike

const adapter = createMiniProgramAdapter(api, 'alipay')
const options: PosterOptions<MiniProgramCanvas> = { node: canvas, adapter }
const poster = new CanvasPoster(options)
const element: PosterRect<MiniProgramPointerEvent, MiniProgramCanvas> = {
  type: 'rect',
  width: ({ containerWidth }) => containerWidth / 2,
  onClick(event, options) {
    void event.detail
    void this.type
    options.node.createImage?.()
  },
}

void poster.draw([element])
