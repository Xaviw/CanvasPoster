import { describe, expect, it, vi } from 'vitest'
import { CanvasPoster } from '../src/index'
import { createMockDrawingAdapter, MockCanvas, rect } from './helpers/canvas'

describe('移动浏览器', () => {
  it('将移动端显示坐标映射到海报设计坐标', async () => {
    const canvas = new MockCanvas()
    canvas.style = { width: '150px', height: '75px' }
    canvas.clientWidth = 150
    canvas.clientHeight = 75
    canvas.getBoundingClientRect.mockReturnValue({ width: 150, height: 75 })
    const handler = vi.fn()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), width: 300, height: 150, dpr: 3 })
    await poster.draw([rect({ left: 100, top: 50, width: 50, height: 50, onClick: handler })])
    canvas.click(60, 30)
    expect(handler).toHaveBeenCalledOnce()
    expect(canvas.width).toBe(900)
  })

  it('Canvas 显示尺寸变化后仍能正确命中', async () => {
    const canvas = new MockCanvas()
    const handler = vi.fn()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), width: 750, height: 1000, dpr: 1 })
    await poster.draw([rect({ left: 100, top: 600, width: 200, height: 100, onClick: handler })])
    canvas.clientWidth = 431
    canvas.clientHeight = 575
    canvas.click(431 * 200 / 750, 575 * 650 / 1000)
    expect(handler).toHaveBeenCalledOnce()
  })

  it('旋转后按视觉范围命中', async () => {
    const canvas = new MockCanvas()
    const handler = vi.fn()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), dpr: 1 })
    await poster.draw([rect({ left: 100, top: 50, width: 100, height: 20, rotate: 90, onClick: handler })])
    poster.clickHandler({ offsetX: 120, offsetY: 60 })
    poster.clickHandler({ offsetX: 150, offsetY: 60 })
    expect(handler).toHaveBeenCalledOnce()
    expect(canvas.context.rotate).toHaveBeenCalledWith(Math.PI / 2)
  })

  it('支持响应式尺寸函数与 emoji 字素换行', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), width: 320, height: 200, dpr: 1 })
    await poster.draw([
      rect({ width: ({ parentWidth }: { parentWidth: number }) => parentWidth / 2 }),
      { type: 'text', content: 'A👨‍👩‍👧‍👦B', width: 20, top: 60 },
    ])
    expect(canvas.context.fillText).toHaveBeenCalledWith('👨‍👩‍👧‍👦', expect.any(Number), expect.any(Number))
  })
})
