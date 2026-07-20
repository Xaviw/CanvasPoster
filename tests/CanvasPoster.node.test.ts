import { describe, expect, it } from 'vitest'
import { CanvasPoster, createCanvas, exportCanvas } from '../src/node'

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
})
