import { CanvasPoster, createCanvas, exportCanvas } from '@xaviw/canvas-poster/node'
import type { NodeCanvas, NodeExportOptions, NodePosterOptions } from '@xaviw/canvas-poster/node'
import type { ElementHandler, PosterCurve, PosterElementOptions, PosterEllipse, PosterPointerEvent } from '@xaviw/canvas-poster'

const canvas: NodeCanvas = createCanvas(300, 150)
const options: NodePosterOptions = { node: canvas }
const poster = new CanvasPoster(options)
const exportOptions: NodeExportOptions = { type: 'image/png' }
const jpegOptions: NodeExportOptions = { type: 'image/jpeg', quality: 0.8 }
const buffer: Promise<Buffer> = exportCanvas(canvas, exportOptions)
const jpegBuffer: Promise<Buffer> = exportCanvas(canvas, jpegOptions)
const ellipse: PosterEllipse<PosterPointerEvent, NodeCanvas> = { type: 'ellipse', width: 80, height: 40, backgroundColor: '#fff' }
const curve: PosterCurve<PosterPointerEvent, NodeCanvas> = {
  type: 'curve',
  start: [0, 40],
  segments: [
    { type: 'quadratic', control: [40, 0], end: [80, 40] },
    { type: 'cubic', control1: [100, 80], control2: [140, 0], end: [160, 40] },
  ],
}

type Badge = PosterElementOptions<PosterPointerEvent, NodeCanvas> & { type: 'badge', color: string }
const badge: ElementHandler<Badge, NodeCanvas> = config => ({
  box: { x: 0, y: 0, width: 10, height: 10 },
  render: () => void config.color,
})
const customPoster = new CanvasPoster({ node: canvas, elements: { badge } })

void poster.draw([{ type: 'rect', width: 300, height: 150, backgroundColor: '#fff' }])
void poster.draw([ellipse])
void poster.draw([curve])
void poster.draw([{ type: 'rect', onClick: () => undefined }])
void customPoster.draw([{ type: 'badge', color: '#f00' }])
void buffer
void jpegBuffer

// @ts-expect-error Node.js 入口不接受选择器字符串
new CanvasPoster({ node: '#poster' })

// @ts-expect-error Node.js 导出不支持 WebP
const invalidExportOptions: NodeExportOptions = { type: 'image/webp' }
void invalidExportOptions

// @ts-expect-error 自定义元素必须提供 color
void customPoster.draw([{ type: 'badge' }])
