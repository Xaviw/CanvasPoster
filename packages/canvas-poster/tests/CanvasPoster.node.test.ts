import { describe, expect, it, vi } from 'vitest'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { CanvasPoster, createCanvas, exportCanvas } from '../src/node'
import type { NodeCanvas } from '../src/node'
import type { ElementHandler, PosterElementOptions, PosterPointerEvent } from '../src/index'

const PNG_DATA_URL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+XbqXWQAAAABJRU5ErkJggg=='
const SVG_SOURCE = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1" fill="red"/></svg>'
const FONT_PATH = createRequire(import.meta.url).resolve('@fontsource/abel/files/abel-latin-400-normal.woff')

describe('Node.js 服务端导出', () => {
  it('在真实 Canvas 中绘制二次和三次贝塞尔曲线', async () => {
    const canvas = createCanvas(120, 80)
    const poster = new CanvasPoster({ node: canvas })

    await poster.draw([{
      type: 'curve',
      start: [10, 60],
      segments: [
        { type: 'quadratic', control: [30, 10], end: [50, 60] },
        { type: 'cubic', control1: [65, 10], control2: [90, 10], end: [110, 60] },
      ],
      lineWidth: 4,
      lineColor: '#ff0000',
    }])

    const context = canvas.getContext('2d') as unknown as { getImageData: (x: number, y: number, width: number, height: number) => { data: Uint8ClampedArray } }
    expect(context.getImageData(30, 35, 1, 1).data[3]).toBeGreaterThan(0)
    expect(context.getImageData(79, 23, 1, 1).data[3]).toBeGreaterThan(0)
    expect(context.getImageData(5, 5, 1, 1).data[3]).toBe(0)
  })

  it('在真实 Canvas 中绘制椭圆而非外接矩形', async () => {
    const canvas = createCanvas(100, 60)
    const poster = new CanvasPoster({ node: canvas })

    await poster.draw([{ type: 'ellipse', left: 10, top: 10, width: 80, height: 40, backgroundColor: '#ff0000' }])

    const context = canvas.getContext('2d') as unknown as { getImageData: (x: number, y: number, width: number, height: number) => { data: Uint8ClampedArray } }
    expect(context.getImageData(50, 30, 1, 1).data[3]).toBe(255)
    expect(context.getImageData(11, 11, 1, 1).data[3]).toBe(0)
  })

  it('使用真实 Canvas 绘制 Poster 并导出 PNG Buffer', async () => {
    const canvas = createCanvas(120, 80)
    const poster = new CanvasPoster({ node: canvas })

    await poster.draw([
      { type: 'rect', width: 120, height: 80, backgroundColor: '#ffffff' },
      { type: 'text', content: 'CanvasPoster', left: 8, top: 8, fontSize: 16 },
    ])

    const buffer = await exportCanvas(canvas)

    expect(Buffer.isBuffer(buffer)).toBe(true)
    expect([...buffer.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
  })

  it('图片加载失败时终止绘制', async () => {
    const poster = new CanvasPoster({ node: createCanvas(20, 20) })

    await expect(poster.draw([
      { type: 'image', src: resolve('tests/fixtures/missing.png') },
    ])).rejects.toThrow()
  })

  it('加载相对本地路径、Data URL 和 SVG 字符串图片', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'canvas-poster-'))
    const imagePath = join(directory, 'pixel.png')
    await writeFile(imagePath, Buffer.from(PNG_DATA_URL.slice(PNG_DATA_URL.indexOf(',') + 1), 'base64'))

    try {
      const poster = new CanvasPoster({ node: createCanvas(20, 20) })
      await poster.draw([
        { type: 'image', src: relative(process.cwd(), imagePath), width: 5, height: 5 },
        { type: 'image', src: PNG_DATA_URL, left: 5, width: 5, height: 5 },
        { type: 'image', src: SVG_SOURCE, left: 10, width: 5, height: 5 },
      ])
    }
    finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  it('显式字体文件无效时终止绘制', async () => {
    const poster = new CanvasPoster({ node: createCanvas(20, 20) })

    await expect(poster.draw([{
      type: 'text',
      content: 'A',
      fontFamily: 'MissingFont',
      fontFamilySrc: resolve('tests/fixtures/missing.ttf'),
    }])).rejects.toThrow()
  })

  it('本地字体按规范化路径复用并拒绝同名字体冲突', async () => {
    const family = 'CanvasPosterNodeTestFont'
    const poster = new CanvasPoster({ node: createCanvas(20, 20) })

    await poster.draw([{
      type: 'text',
      content: 'A',
      fontFamily: family,
      fontFamilySrc: relative(process.cwd(), FONT_PATH),
    }])
    await poster.draw([{
      type: 'text',
      content: 'B',
      fontFamily: family,
      fontFamilySrc: FONT_PATH,
    }])
    await expect(poster.draw([{
      type: 'text',
      content: 'C',
      fontFamily: family,
      fontFamilySrc: resolve('tests/fixtures/other.ttf'),
    }])).rejects.toThrow(`字体 ${family} 已映射到其他文件`)
  })

  it('显式字体来源不接受 URL', async () => {
    const poster = new CanvasPoster({ node: createCanvas(20, 20) })

    await expect(poster.draw([{
      type: 'text',
      content: 'A',
      fontFamily: 'RemoteFont',
      fontFamilySrc: 'https://example.com/font.ttf',
    }])).rejects.toThrow('仅支持本地文件路径')
  })

  it('导出默认质量和指定质量的 JPEG Buffer', async () => {
    const canvas = createCanvas(20, 20)

    const defaultQuality = await exportCanvas(canvas, { type: 'image/jpeg' })
    const customQuality = await exportCanvas(canvas, { type: 'image/jpeg', quality: 0.8 })

    expect([...defaultQuality.subarray(0, 3)]).toEqual([255, 216, 255])
    expect([...customQuality.subarray(0, 3)]).toEqual([255, 216, 255])
  })

  it('PNG 接受并忽略质量', async () => {
    const buffer = await exportCanvas(createCanvas(20, 20), { quality: 0 })

    expect([...buffer.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
  })

  it.each([0, -1, 1.1, Number.NaN, '0.8'])('拒绝无效 JPEG 质量：%s', async (quality) => {
    await expect(exportCanvas(createCanvas(20, 20), {
      type: 'image/jpeg',
      quality,
    } as any)).rejects.toThrow(TypeError)
  })

  it('拒绝不支持的导出格式', async () => {
    await expect(exportCanvas(createCanvas(20, 20), {
      type: 'image/webp',
    } as any)).rejects.toThrow(TypeError)
  })

  it('DPR 只改变输出像素尺寸并保持逻辑布局', async () => {
    const standardCanvas = createCanvas(40, 20)
    const scaledCanvas = createCanvas(40, 20)
    const observed: Array<[number, number, number]> = []
    const standardPoster = new CanvasPoster({ node: standardCanvas })
    const scaledPoster = new CanvasPoster({ node: scaledCanvas, dpr: 2 })

    await standardPoster.draw([({ width, height, dpr }) => { observed.push([width, height, dpr]) }])
    await scaledPoster.draw([({ width, height, dpr }) => { observed.push([width, height, dpr]) }])

    expect([standardCanvas.width, standardCanvas.height]).toEqual([40, 20])
    expect([scaledCanvas.width, scaledCanvas.height]).toEqual([80, 40])
    expect(observed).toEqual([[40, 20, 1], [40, 20, 2]])
  })

  it('服务端忽略 onClick 配置', async () => {
    const onClick = vi.fn()
    const poster = new CanvasPoster({ node: createCanvas(20, 20) })

    await poster.draw([{ type: 'rect', width: 20, height: 20, onClick }])
    poster.clickHandler({ offsetX: 10, offsetY: 10 })

    expect(onClick).not.toHaveBeenCalled()
  })

  it('绘制自定义元素', async () => {
    type Badge = PosterElementOptions<PosterPointerEvent, NodeCanvas> & { type: 'badge', color: string }
    const rendered: string[] = []
    const badge: ElementHandler<Badge, NodeCanvas> = config => ({
      box: { x: 0, y: 0, width: 10, height: 10 },
      render: () => rendered.push(config.color),
    })
    const poster = new CanvasPoster({
      node: createCanvas(20, 20),
      elements: { badge },
    })

    await poster.draw([{ type: 'badge', color: '#f00' }])

    expect(rendered).toEqual(['#f00'])
  })
})
