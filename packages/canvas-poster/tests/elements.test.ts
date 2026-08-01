import { describe, expect, it, vi } from 'vitest'
import { CanvasPoster } from '../src/index'
import type { PosterCurveSegment } from '../src/index'
import { createMockDrawingAdapter, MockCanvas, rect } from './helpers/canvas'

const missingCurveMethods: Array<['quadraticCurveTo' | 'bezierCurveTo', PosterCurveSegment]> = [
  ['quadraticCurveTo', { type: 'quadratic', control: [1, 1], end: [2, 2] }],
  ['bezierCurveTo', { type: 'cubic', control1: [1, 1], control2: [2, 2], end: [3, 3] }],
]

describe('绘制元素', () => {
  it('曲线按顺序绘制可混用的二次和三次贝塞尔段', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), width: 200, height: 100, dpr: 1 })

    await poster.draw([{
      type: 'curve',
      start: [({ parentWidth }) => parentWidth / 10, ({ parentHeight }) => parentHeight / 5],
      segments: [
        { type: 'quadratic', control: [80, 0], end: [100, 50] },
        { type: 'cubic', control1: [120, 60], control2: [160, 80], end: [180, 100] },
      ],
    }])

    expect(canvas.context.moveTo).toHaveBeenCalledWith(20, 20)
    expect(canvas.context.quadraticCurveTo).toHaveBeenCalledWith(80, 0, 100, 50)
    expect(canvas.context.bezierCurveTo).toHaveBeenCalledWith(120, 60, 160, 80, 180, 100)
    expect(canvas.context.beginPath.mock.invocationCallOrder[0]).toBeLessThan(canvas.context.quadraticCurveTo.mock.invocationCallOrder[0]!)
    expect(canvas.context.quadraticCurveTo.mock.invocationCallOrder[0]).toBeLessThan(canvas.context.bezierCurveTo.mock.invocationCallOrder[0]!)
  })

  it('曲线复用描边、阴影和闭合填充样式', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), dpr: 1 })

    await poster.draw([{
      type: 'curve',
      start: [10, 10],
      segments: [{ type: 'quadratic', control: [20, 0], end: [30, 10] }],
      closePath: true,
      backgroundColor: '#fff',
      lineWidth: 4,
      lineColor: '#123456',
      lineDash: [3, 2],
      lineDashOffset: 1,
      lineCap: 'round',
      lineJoin: 'bevel',
      miterLimit: 5,
      shadowBlur: 6,
      shadowColor: '#654321',
      shadowOffsetX: 2,
      shadowOffsetY: 3,
    }])

    expect(canvas.context.lineWidth).toBe(4)
    expect(canvas.context.strokeStyle).toBe('#123456')
    expect(canvas.context.setLineDash).toHaveBeenCalledWith([3, 2])
    expect(canvas.context.lineDashOffset).toBe(1)
    expect(canvas.context.lineCap).toBe('round')
    expect(canvas.context.lineJoin).toBe('bevel')
    expect(canvas.context.miterLimit).toBe(5)
    expect(canvas.context.shadowBlur).toBe(6)
    expect(canvas.context.shadowColor).toBe('#654321')
    expect(canvas.context.shadowOffsetX).toBe(2)
    expect(canvas.context.shadowOffsetY).toBe(3)
    expect(canvas.context.closePath).toHaveBeenCalledOnce()
    expect(canvas.context.fill).toHaveBeenCalledOnce()
    expect(canvas.context.stroke).toHaveBeenCalledOnce()
  })

  it('未闭合曲线不填充背景', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), dpr: 1 })

    await poster.draw([{
      type: 'curve',
      start: [10, 10],
      segments: [{ type: 'quadratic', control: [20, 0], end: [30, 10] }],
      backgroundColor: '#fff',
    }])

    expect(canvas.context.closePath).not.toHaveBeenCalled()
    expect(canvas.context.fill).not.toHaveBeenCalled()
  })

  it('曲线元素盒使用真实极值并参与相对定位、旋转和点击', async () => {
    const canvas = new MockCanvas()
    const onClick = vi.fn()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), width: 240, height: 140, debug: true, dpr: 1 })

    await poster.draw([
      { type: 'rect', id: 'card', left: 20, top: 10, width: 200, height: 100 },
      {
        type: 'curve',
        relativeTo: 'card',
        start: [0, 0],
        segments: [{ type: 'quadratic', control: [100, 100], end: [200, 0] }],
        lineWidth: 4,
        rotate: 90,
        onClick,
      },
    ])
    poster.clickHandler({ offsetX: 120, offsetY: 35 })

    expect(canvas.context.strokeRect).toHaveBeenCalledWith(-2, -2, 204, 54)
    expect(canvas.context.translate).toHaveBeenCalledWith(20, 10)
    expect(canvas.context.rotate).toHaveBeenCalledWith(Math.PI / 2)
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('三次曲线元素盒不使用控制点外框', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), width: 120, height: 120, debug: true, dpr: 1 })

    await poster.draw([{
      type: 'curve',
      start: [0, 0],
      segments: [{ type: 'cubic', control1: [0, 100], control2: [100, 100], end: [100, 0] }],
      lineWidth: 2,
    }])

    expect(canvas.context.strokeRect).toHaveBeenCalledWith(-1, -1, 102, 77)
  })

  it.each([
    [{ start: [Number.NaN, 0], segments: [{ type: 'quadratic', control: [1, 1], end: [2, 2] }] }, 'start'],
    [{ start: [0, 0], segments: [] }, 'segments'],
    [{ start: [0, 0], segments: [{ type: 'arc', end: [2, 2] }] }, 'segments[0].type'],
    [{ start: [0, 0], segments: [{ type: 'quadratic', end: [2, 2] }] }, 'segments[0].control'],
    [{ start: [0, 0], segments: [{ type: 'cubic', control1: [1, 1], end: [2, 2] }] }, 'segments[0].control2'],
  ])('曲线拒绝无效配置且不会部分绘制', async (curve, message) => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), dpr: 1 })

    await expect(poster.draw([{ type: 'curve', ...curve } as any])).rejects.toThrow(message as string)
    expect(canvas.context.beginPath).not.toHaveBeenCalled()
    expect(canvas.context.stroke).not.toHaveBeenCalled()
  })

  it.each(missingCurveMethods)('仅在使用对应曲线段时要求宿主支持 %s', async (method, segment) => {
    const canvas = new MockCanvas()
    Reflect.set(canvas.context, method, undefined)
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), dpr: 1 })

    await expect(poster.draw([{ type: 'curve', start: [0, 0], segments: [segment] }])).rejects.toThrow(method)
    expect(canvas.context.beginPath).not.toHaveBeenCalled()
  })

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
