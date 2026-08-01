import { describe, expect, it, vi } from 'vitest'
import { CanvasPoster } from '../src/index'
import { createMockDrawingAdapter, MockCanvas, rect } from './helpers/canvas'

describe('绘制元素', () => {
  it('椭圆按外接矩形绘制填充和边框', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), dpr: 1 })

    await poster.draw([{
      type: 'ellipse',
      left: 20,
      top: 10,
      width: 80,
      height: 40,
      backgroundColor: '#fff',
      border: { lineWidth: 2, lineColor: '#000' },
      shadowBlur: 4,
      shadowColor: '#123456',
    }])

    expect(canvas.context.translate).toHaveBeenCalledWith(60, 30)
    expect(canvas.context.scale).toHaveBeenCalledWith(40, 20)
    expect(canvas.context.arcTo).toHaveBeenCalledWith(1, -1, 1, 1, 1)
    expect(canvas.context.fill).toHaveBeenCalledOnce()
    expect(canvas.context.stroke).toHaveBeenCalledOnce()
    expect(canvas.context.shadowBlur).toBe(4)
    expect(canvas.context.shadowColor).toBe('#123456')
  })

  it('椭圆复用盒布局的缺省、双侧间距、零值和负尺寸语义', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), width: 200, height: 100, dpr: 1 })

    await poster.draw([{ type: 'ellipse', left: 10, backgroundColor: '#fff' }])
    expect(canvas.context.scale).toHaveBeenCalledWith(95, 50)

    await poster.draw([{ type: 'ellipse', left: 10, right: 20, top: 5, bottom: 15, backgroundColor: '#fff' }])
    expect(canvas.context.scale).toHaveBeenCalledWith(85, 40)

    await poster.draw([{ type: 'ellipse', width: 0, height: 40, backgroundColor: '#fff' }])
    expect(canvas.context.fill).toHaveBeenCalledTimes(2)

    await expect(poster.draw([{ type: 'ellipse', width: -1 }])).rejects.toThrow('width 必须是非负数值')
  })

  it('椭圆复用相对定位、旋转和外接矩形点击命中', async () => {
    const canvas = new MockCanvas()
    const onClick = vi.fn()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), width: 200, height: 100, dpr: 1 })

    await poster.draw([
      { type: 'rect', id: 'card', left: 20, top: 10, width: 100, height: 60 },
      { type: 'ellipse', relativeTo: 'card', left: 10, top: 5, width: 80, height: 40, rotate: 90, backgroundColor: '#fff', onClick },
    ])
    poster.clickHandler({ offsetX: 105, offsetY: 52.5 })

    expect(canvas.context.rotate).toHaveBeenCalledWith(Math.PI / 2)
    expect(canvas.context.translate).toHaveBeenCalledWith(20, 10)
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('矩形显式零尺寸不会退化为自动填充', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), width: 200, height: 100, dpr: 1 })
    await poster.draw([rect({ width: 0 })])
    expect(canvas.context.fill).not.toHaveBeenCalled()
  })

  it('双侧间距交叉时保留起始位置并将尺寸归零', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), width: 100, height: 50, debug: true, dpr: 1 })
    await poster.draw([rect({ left: 80, right: 30, width: undefined })])
    expect(canvas.context.strokeRect).toHaveBeenCalledWith(80, 0, 0, 50)
  })

  it('矩形自动尺寸填充定位边后的剩余空间', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), width: 100, height: 50, debug: true, dpr: 1 })
    await poster.draw([rect({ left: 10, width: undefined })])
    expect(canvas.context.strokeRect).toHaveBeenCalledWith(10, 0, 90, 50)
  })

  it('图片与矩形共享交叉间距语义', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), width: 100, height: 50, debug: true, dpr: 1 })
    await poster.draw([{ type: 'image', src: 'mock://image', left: 80, right: 30, height: 10 }])
    expect(canvas.context.strokeRect).toHaveBeenCalledWith(80, 0, 0, 10)
  })

  it('文本对齐只影响显式元素盒内的绘制', async () => {
    const canvas = new MockCanvas()
    const handler = vi.fn()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), width: 200, height: 100, debug: true, dpr: 1 })
    await poster.draw([{ type: 'text', content: 'abc', left: 20, width: 100, textAlign: 'right', onClick: handler }])
    expect(canvas.context.fillText).toHaveBeenCalledWith('abc', 90, 9)
    expect(canvas.context.strokeRect).toHaveBeenCalledWith(20, 0, 100, 12)
    poster.clickHandler({ offsetX: 30, offsetY: 5 })
    expect(handler).toHaveBeenCalledOnce()
  })

  it('定位回调在单次元素布局中只求值一次', async () => {
    const canvas = new MockCanvas()
    const width = vi.fn(({ parentWidth, intrinsicWidth }) => parentWidth / 2 + intrinsicWidth)
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), width: 200, height: 100, dpr: 1 })
    await poster.draw([{ type: 'image', src: 'mock://image', width, height: 20 }])
    expect(width).toHaveBeenCalledOnce()
    expect(width).toHaveBeenCalledWith({ parentWidth: 200, parentHeight: 100, intrinsicWidth: 200, intrinsicHeight: 100 })
  })

  it('负尺寸会明确拒绝本次绘制', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), dpr: 1 })
    await expect(poster.draw([rect({ width: -1 })])).rejects.toThrow('width 必须是非负数值')
  })

  it('矩形缺省尺寸会填满父容器，圆角函数使用自身尺寸', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), width: 200, height: 100, dpr: 1 })
    await poster.draw([rect({ width: undefined, height: undefined, borderRadius: ({ boxWidth }: { boxWidth: number }) => boxWidth / 4 })])
    expect(canvas.context.arcTo).toHaveBeenCalledWith(200, 0, 200, 100, 50)
  })

  it('aspectFill 从图片中心裁切，aspectFit 在目标区域居中', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), dpr: 1 })
    await poster.draw([{
      type: 'image',
      src: 'mock://wide',
      width: 100,
      height: 100,
      mode: 'aspectFill',
    }])
    expect(canvas.context.drawImage).toHaveBeenCalledWith(expect.anything(), 50, 0, 100, 100, 0, 0, 100, 100)

    await poster.draw([{
      type: 'image',
      src: 'mock://wide',
      width: 100,
      height: 100,
      mode: 'aspectFit',
    }])
    expect(canvas.context.drawImage).toHaveBeenLastCalledWith(expect.anything(), 0, 0, 200, 100, 0, 25, 100, 50)
  })

  it('图片围绕自身区域翻转', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), dpr: 1 })
    await poster.draw([{ type: 'image', src: 'mock://image', left: 20, width: 80, height: 40, flipX: true }])
    expect(canvas.context.translate).toHaveBeenCalledWith(120, 0)
    expect(canvas.context.scale).toHaveBeenCalledWith(-1, 1)
  })
})
