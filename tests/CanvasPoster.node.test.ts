import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { CanvasPoster, createCanvas, exportCanvas } from '../src/node'

const PNG_DATA_URL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+XbqXWQAAAABJRU5ErkJggg=='
const SVG_SOURCE = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1" fill="red"/></svg>'
const FONT_PATHS = [
  'C:\\Windows\\Fonts\\arial.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
  '/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf',
  '/System/Library/Fonts/Supplemental/Arial.ttf',
]

describe('Node.js 服务端导出', () => {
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
    const fontPath = FONT_PATHS.find(existsSync)
    if (!fontPath)
      throw new Error('测试环境中未找到可用的本地字体')
    const family = 'CanvasPosterNodeTestFont'
    const poster = new CanvasPoster({ node: createCanvas(20, 20) })

    await poster.draw([{
      type: 'text',
      content: 'A',
      fontFamily: family,
      fontFamilySrc: relative(process.cwd(), fontPath),
    }])
    await poster.draw([{
      type: 'text',
      content: 'B',
      fontFamily: family,
      fontFamilySrc: fontPath,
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
})
