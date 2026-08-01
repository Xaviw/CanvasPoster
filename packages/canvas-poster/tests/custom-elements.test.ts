import { describe, expect, it, vi } from 'vitest'
import { CanvasPoster, layoutElement } from '../src/index'
import type { ElementHandler, PosterElementOptions, PosterPointerEvent, PosterPositionOptions } from '../src/index'
import { createMockDrawingAdapter, MockCanvas } from './helpers/canvas'

describe('自定义元素', () => {
  it('拒绝覆盖内置曲线类型', () => {
    const canvas = new MockCanvas()

    expect(() => new CanvasPoster({
      node: canvas,
      drawingAdapter: createMockDrawingAdapter(canvas),
      elements: {
        curve: () => ({ box: { x: 0, y: 0, width: 0, height: 0 }, render: () => {} }),
      },
    } as any)).toThrow('不能覆盖内置元素类型：curve')
  })

  it('拒绝覆盖内置椭圆类型', () => {
    const canvas = new MockCanvas()

    expect(() => new CanvasPoster({
      node: canvas,
      drawingAdapter: createMockDrawingAdapter(canvas),
      elements: {
        ellipse: () => ({ box: { x: 0, y: 0, width: 0, height: 0 }, render: () => {} }),
      },
    } as any)).toThrow('不能覆盖内置元素类型：ellipse')
  })

  it('拒绝覆盖内置元素类型', () => {
    const canvas = new MockCanvas()

    expect(() => new CanvasPoster({
      node: canvas,
      drawingAdapter: createMockDrawingAdapter(canvas),
      elements: {
        rect: () => ({ box: { x: 0, y: 0, width: 0, height: 0 }, render: () => {} }),
      },
    } as any)).toThrow('不能覆盖内置元素类型：rect')
  })

  it('拒绝非函数元素处理器', () => {
    const canvas = new MockCanvas()

    expect(() => new CanvasPoster({
      node: canvas,
      drawingAdapter: createMockDrawingAdapter(canvas),
      elements: { badge: null },
    } as any)).toThrow('badge 元素处理器必须是函数')
  })

  it('拒绝处理器返回无效元素计划', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({
      node: canvas,
      drawingAdapter: createMockDrawingAdapter(canvas),
      elements: {
        broken: (config: { type: 'broken' }) => ({
          box: { x: 0, y: 0, width: Number.NaN, height: 10 },
          render: () => void config,
        }),
      },
    })

    await expect(poster.draw([{ type: 'broken' }])).rejects.toThrow('索引 0 元素处理器返回了无效元素计划')
  })

  it('实例可以注册并绘制自定义元素', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({
      node: canvas,
      drawingAdapter: createMockDrawingAdapter(canvas),
      dpr: 1,
      elements: {
        badge: (config: { type: 'badge', color: string }) => ({
          box: { x: 4, y: 5, width: 20, height: 10 },
          render: () => {
            canvas.context.fillStyle = config.color
            canvas.context.fillRect(4, 5, 20, 10)
          },
        }),
      },
    })

    await poster.draw([{ type: 'badge', color: '#0af' }])

    expect(canvas.context.fillRect).toHaveBeenCalledWith(4, 5, 20, 10)
  })

  it('自定义盒状元素复用公共布局并获得核心元素语义', async () => {
    const canvas = new MockCanvas()
    const onClick = vi.fn()
    const renderedAlpha: number[] = []
    type Badge = PosterElementOptions<PosterPointerEvent, MockCanvas> & PosterPositionOptions & {
      type: 'badge'
      color: string
    }
    const badge: ElementHandler<Badge, MockCanvas> = (config, parent) => {
      const plan = layoutElement(config, parent, { width: 0, height: 0 }, constraints => ({
        width: constraints.availableWidth,
        height: 10,
        data: undefined,
      }))
      return {
        box: plan.box,
        render: () => {
          renderedAlpha.push(canvas.context.globalAlpha)
          canvas.context.fillStyle = config.color
          canvas.context.fillRect(plan.box.x, plan.box.y, plan.box.width, plan.box.height)
        },
      }
    }
    const poster = new CanvasPoster({
      node: canvas,
      drawingAdapter: createMockDrawingAdapter(canvas),
      debug: true,
      dpr: 1,
      elements: { badge },
    })

    await poster.draw([
      { type: 'rect', id: 'card', left: 20, top: 30, width: 100, height: 50 },
      { type: 'badge', relativeTo: 'card', color: '#0af', left: 10, right: 10, top: 5, rotate: 90, globalAlpha: 0.5, onClick },
    ])
    poster.clickHandler({ offsetX: 70, offsetY: 40 })

    expect(canvas.context.fillRect).toHaveBeenCalledWith(10, 5, 80, 10)
    expect(canvas.context.strokeRect).toHaveBeenCalledWith(10, 5, 80, 10)
    expect(canvas.context.rotate).toHaveBeenCalledWith(Math.PI / 2)
    expect(renderedAlpha).toEqual([0.5])
    expect(onClick).toHaveBeenCalledOnce()
  })
})
