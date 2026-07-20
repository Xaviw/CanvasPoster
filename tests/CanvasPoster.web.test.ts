import { afterEach, describe, expect, it, vi } from 'vitest'
import { CanvasPoster } from '../src/index'
import { saveCanvasAsImage } from '../src/web'
import { createBrowserDrawingAdapter } from '../src/platform/browser'
import { createMockDrawingAdapter, MockCanvas, MockImage, rect } from './helpers/canvas'

describe('PC 浏览器', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('按 CSS 尺寸和 DPR 初始化画布', async () => {
    const canvas = new MockCanvas()
    canvas.style = { width: '240px', height: '120px' }
    canvas.clientWidth = 240
    canvas.clientHeight = 120
    canvas.getBoundingClientRect.mockReturnValue({ width: 240, height: 120 })
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), dpr: 2 })
    await poster.draw([])
    expect(canvas.width).toBe(480)
    expect(canvas.height).toBe(240)
    expect(canvas.context.scale).toHaveBeenCalledWith(2, 2)
  })

  it('字体加载失败时继续绘制', async () => {
    const canvas = new MockCanvas()
    class FailingFontFace {
      load(): Promise<never> {
        return Promise.reject(new Error('font failed'))
      }
    }
    vi.stubGlobal('FontFace', FailingFontFace)
    vi.stubGlobal('document', { fonts: { add: vi.fn() } })
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createBrowserDrawingAdapter(), dpr: 1 })

    await expect(poster.draw([{
      type: 'text',
      content: 'A',
      fontFamily: 'FailedFont',
      fontFamilySrc: '/failed.woff2',
    }])).resolves.toBeUndefined()
    expect(canvas.context.fillText).toHaveBeenCalled()
  })

  it('绘制矩形、线条和自定义函数，默认不绘制调试框', async () => {
    const canvas = new MockCanvas()
    const custom = vi.fn(({ ctx }) => ctx.fillRect(1, 2, 3, 4))
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), width: 300, height: 150, dpr: 1 })
    await poster.draw([
      rect({ border: { lineWidth: 2, lineColor: '#f00' } }),
      { type: 'line', points: [[0, 0], [100, 50]], lineColor: '#333' },
      custom,
    ])
    expect(custom).toHaveBeenCalledOnce()
    expect(canvas.context.fill).toHaveBeenCalled()
    expect(canvas.context.lineTo).toHaveBeenCalledWith(100, 50)
    expect(canvas.context.strokeRect).not.toHaveBeenCalled()
  })

  it('仅在 debug 开启时绘制元素盒模型', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), debug: { lineColor: '#0f0', lineWidth: 3 }, dpr: 1 })
    await poster.draw([rect()])
    expect(canvas.context.strokeRect).toHaveBeenCalledWith(0, 0, 100, 50)
  })

  it('重复 draw 不会叠加事件监听，并优先命中后绘制的元素', async () => {
    const canvas = new MockCanvas()
    const bottom = vi.fn()
    const top = vi.fn()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), dpr: 1 })
    const elements = [rect({ onClick: bottom }), rect({ left: 10, top: 10, onClick: top })]
    await poster.draw(elements)
    await poster.draw(elements)
    canvas.click(20, 20)
    expect(top).toHaveBeenCalledOnce()
    expect(bottom).not.toHaveBeenCalled()
    expect(canvas.listeners.get('click')?.size).toBe(1)
    poster.destroy()
    expect(canvas.listeners.get('click')?.size).toBe(0)
  })

  it('并发 draw 严格按调用顺序绘制', async () => {
    const canvas = new MockCanvas()
    class DelayedImage extends MockImage {
      private delayedSource = ''

      override get src(): string {
        return this.delayedSource
      }

      override set src(value: string) {
        this.delayedSource = value
        setTimeout(() => this.onload?.(), value === 'A' ? 20 : 0)
      }
    }
    canvas.createImage.mockImplementation(() => new DelayedImage())
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), dpr: 1 })
    const first = poster.draw([{ type: 'image', src: 'A', width: 10, height: 10 }])
    const second = poster.draw([{ type: 'image', src: 'B', width: 10, height: 10 }])
    await Promise.all([first, second])
    expect(canvas.context.drawImage.mock.calls.map(call => call[0].src)).toEqual(['A', 'B'])
  })

  it('draw 失败后恢复旧点击映射和事件监听', async () => {
    const canvas = new MockCanvas()
    const handler = vi.fn()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), dpr: 1 })
    await poster.draw([rect({ onClick: handler })])
    await expect(poster.draw([async () => { throw new Error('render failed') }])).rejects.toThrow('render failed')
    canvas.click(10, 10)
    expect(handler).toHaveBeenCalledOnce()
    expect(canvas.listeners.get('click')?.size).toBe(1)
  })

  it('支持相对定位并拒绝循环依赖', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), dpr: 1 })
    await poster.draw([
      rect({ id: 'parent', left: 20, top: 30 }),
      rect({ relativeTo: 'parent', left: 5, top: 6, width: 10, height: 10 }),
    ])
    expect(canvas.context.translate).toHaveBeenCalledWith(20, 30)

    await expect(poster.draw([
      rect({ id: 'a', relativeTo: 'b' }),
      rect({ id: 'b', relativeTo: 'a' }),
    ])).rejects.toThrow('循环依赖')
  })

  it('测量普通文本与多段换行文本', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), dpr: 1 })
    await expect(poster.measure({ content: 'abc', fontSize: 20 })).resolves.toMatchObject({ width: 30 })
    const result = await poster.measureHeight({ type: 'text', content: 'abcdef', lineClamp: 2 }, 25)
    expect(result.width).toBe(20)
    expect(result.height).toBe(24)
    expect(result.fullWidth).toBe(60)
  })

  it('函数型 right/bottom 正确定位文本', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), dpr: 1 })
    await poster.draw([{
      type: 'text',
      content: 'abc',
      right: ({ parentWidth }) => parentWidth / 10,
      bottom: ({ parentHeight }) => parentHeight / 7.5,
      textAlign: 'right',
    }])
    expect(canvas.context.fillText).toHaveBeenCalledWith('abc', 240, 127)
  })

  it('同样式文本保持整段塑形和 kerning', async () => {
    const canvas = new MockCanvas()
    canvas.context.measureText.mockImplementation(text => ({
      width: text === 'AV' ? 15 : Array.from(text).length * 10,
      fontBoundingBoxAscent: 8,
      fontBoundingBoxDescent: 2,
    }))
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), dpr: 1 })
    await poster.draw([{ type: 'text', content: 'AV', width: 100 }])
    expect(canvas.context.fillText).toHaveBeenCalledTimes(1)
    expect(canvas.context.fillText).toHaveBeenCalledWith('AV', 0, 9)
  })

  it('通过 toDataURL 导出并触发浏览器下载', async () => {
    const canvas = new MockCanvas()
    const click = vi.fn()
    vi.stubGlobal('document', {
      createElement: () => ({ click, href: '', download: '' }),
    })
    await expect(saveCanvasAsImage(canvas as any, { fileName: 'poster.png' })).resolves.toBe('data:image/png;base64,mock')
    expect(click).toHaveBeenCalledOnce()
    expect(canvas.toDataURL).toHaveBeenCalledWith('image/png', 1)
  })
})
