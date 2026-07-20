import { CanvasPoster, createCanvas, exportCanvas } from '@function-kit/canvas-poster/node'
import type { NodeCanvas, NodeExportOptions, NodePosterOptions } from '@function-kit/canvas-poster/node'

const canvas: NodeCanvas = createCanvas(300, 150)
const options: NodePosterOptions = { node: canvas }
const poster = new CanvasPoster(options)
const exportOptions: NodeExportOptions = { type: 'image/png' }
const buffer: Promise<Buffer> = exportCanvas(canvas, exportOptions)

void poster.draw([{ type: 'rect', width: 300, height: 150, backgroundColor: '#fff' }])
void buffer

// @ts-expect-error Node.js 入口不接受选择器字符串
new CanvasPoster({ node: '#poster' })
