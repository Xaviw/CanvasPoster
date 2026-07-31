import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CanvasPoster,
  createBrowserDrawingAdapter,
  createMiniProgramDrawingAdapter,
  createMiniProgramExportAdapter,
} from '../src/index'
import { detectMiniProgramRuntime } from '../src/miniprogram'
import { revokeCanvasImageUrl, saveCanvasAsImage } from '../src/web'
import { getCanvasDisplaySize } from '../src/platform/browser'
import type { MiniProgramApiLike } from '../src/types/platform'
import { createMockDrawingAdapter, MockCanvas, MockImage, rect } from './helpers/canvas'

describe('兼容性降级分支', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('浏览器适配器支持选择器、DPR、图片与字体加载', async () => {
    const canvas = new MockCanvas()
    const load = vi.fn(async function (this: object) { return this })
    const add = vi.fn()
    class TestImage extends MockImage {}
    class TestFontFace {
      load = load
    }
    vi.stubGlobal('devicePixelRatio', 2.5)
    vi.stubGlobal('Image', TestImage)
    vi.stubGlobal('FontFace', TestFontFace)
    vi.stubGlobal('document', {
      querySelector: vi.fn((selector: string) => selector === '#ok' ? canvas : null),
      fonts: { add },
    })
    const adapter = createBrowserDrawingAdapter()
    expect(await adapter.resolveCanvas('#ok')).toMatchObject({ node: canvas, width: 300, height: 150, dpr: 2.5 })
    expect(() => adapter.resolveCanvas('#missing')).toThrow('未获取到')
    expect(adapter.createImage(canvas)).toBeInstanceOf(TestImage)
    await adapter.loadFont('Poster', '/font.woff2')
    expect(add).toHaveBeenCalledWith(expect.any(TestFontFace))
    expect(load).toHaveBeenCalledOnce()
  })

  it('浏览器能力缺失时使用尺寸和 DPR 回退', async () => {
    const canvas = new MockCanvas()
    canvas.style = { width: '', height: '' }
    canvas.clientWidth = 0
    canvas.clientHeight = 0
    canvas.getBoundingClientRect.mockReturnValue({ width: 0, height: 0 })
    expect(getCanvasDisplaySize(canvas)).toEqual({ width: 300, height: 150 })
    vi.stubGlobal('document', { querySelector: () => canvas })
    vi.stubGlobal('Image', undefined)
    vi.stubGlobal('FontFace', undefined)
    const adapter = createBrowserDrawingAdapter()
    expect(await adapter.resolveCanvas(canvas)).toMatchObject({ dpr: 1 })
    expect(() => adapter.createImage(canvas)).toThrow('Image')
    await expect(adapter.loadFont('Poster', '/font.woff2')).resolves.toBeUndefined()
  })

  it('浏览器按实际布局尺寸解析百分比样式', () => {
    const canvas = new MockCanvas()
    canvas.style = { width: '100%', height: '50vh' }
    canvas.clientWidth = 375
    canvas.clientHeight = 240
    expect(getCanvasDisplaySize(canvas)).toEqual({ width: 375, height: 240 })
  })

  it('网页存在微信 JS SDK 全局时仍优先使用浏览器导出', async () => {
    const canvas = new MockCanvas()
    vi.stubGlobal('wx', { canvasToTempFilePath: vi.fn() })
    vi.stubGlobal('document', { createElement: () => ({ click: vi.fn(), href: '', download: '' }) })
    await expect(saveCanvasAsImage(canvas as any, { save: false })).resolves.toBe('data:image/png;base64,mock')
  })

  it('Blob 导出会下载并按配置回收 URL', async () => {
    vi.useFakeTimers()
    const canvas = new MockCanvas()
    canvas.toDataURL = undefined
    canvas.toBlob = vi.fn(callback => callback({ size: 1, type: 'image/png' }))
    const click = vi.fn()
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:poster', revokeObjectURL })
    vi.stubGlobal('document', { createElement: () => ({ click, href: '', download: '' }) })
    await expect(saveCanvasAsImage(canvas as any, { quality: 2, type: 'text/plain', revokeDelay: 20 })).resolves.toBe('blob:poster')
    expect(canvas.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/png', 1)
    expect(click).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(20)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:poster')
    revokeCanvasImageUrl('data:image/png;base64,x')
    revokeCanvasImageUrl('blob:manual')
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:manual')
  })

  it('导出失败与无导出能力会返回明确错误', async () => {
    const canvas = new MockCanvas()
    canvas.toDataURL = undefined
    canvas.toBlob = vi.fn(callback => callback(null))
    vi.stubGlobal('URL', { createObjectURL: vi.fn(), revokeObjectURL: vi.fn() })
    await expect(saveCanvasAsImage(canvas as any, { save: false })).rejects.toThrow('导出失败')
    canvas.toBlob = undefined
    await expect(saveCanvasAsImage(canvas as any, { save: false })).rejects.toThrow('不支持图片导出')
  })

  it('小程序查询兼容 exec 回调与旧版系统信息 API', async () => {
    const canvas = new MockCanvas()
    const scope = {}
    const query: any = {
      in: vi.fn(() => query),
      select: vi.fn(() => ({ fields: vi.fn(() => query) })),
      exec: vi.fn((callback: (results: unknown[]) => void) => callback([{ node: canvas, width: 120, height: 60 }])),
    }
    const api: MiniProgramApiLike = {
      createSelectorQuery: () => query,
      getSystemInfoSync: () => ({ pixelRatio: 3 }),
    }
    const adapter = createMiniProgramDrawingAdapter(api, 'qq')
    await expect(adapter.resolveCanvas('#canvas', scope)).resolves.toMatchObject({ node: canvas, width: 120, dpr: 3 })
    expect(query.in).toHaveBeenCalledWith(scope)
    await expect(adapter.loadFont('Poster', '/font.woff2')).resolves.toBeUndefined()
  })

  it('小程序缺少选择、图片与保存能力时分别报错', async () => {
    const drawingAdapter = createMiniProgramDrawingAdapter({}, 'unknown')
    await expect(drawingAdapter.resolveCanvas('#missing')).rejects.toThrow('createSelectorQuery')
    expect(() => drawingAdapter.createImage({} as any)).toThrow('createImage')
    const exportAdapter = createMiniProgramExportAdapter({
      canvasToTempFilePath: (options: any) => options.success({ tempFilePath: '/tmp/a.png' }),
    }, 'unknown')
    await expect(exportAdapter.exportCanvas(new MockCanvas(), {
      type: 'image/png',
      quality: 1,
      save: true,
      revokeDelay: 100,
    })).rejects.toThrow('保存图片')
    expect(detectMiniProgramRuntime()).toBeUndefined()
  })

  it('核心参数错误、未注册元素和异步绘制异常均明确处理', async () => {
    const invalid = new CanvasPoster(null as any)
    await expect(invalid.draw([])).rejects.toThrow('参数错误')

    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), dpr: 1 })
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    await poster.draw(null as any)
    await expect(poster.draw([{ type: 'unknown' } as any])).rejects.toThrow('索引 0 未注册元素类型：unknown')
    expect(consoleError).toHaveBeenCalledOnce()

    const restoreCount = canvas.context.restore.mock.calls.length
    await expect(poster.draw([async () => { throw new Error('custom failed') }])).rejects.toThrow('custom failed')
    expect(canvas.context.restore.mock.calls.length).toBe(restoreCount + 1)
  })
})

describe('元素兼容分支', () => {
  afterEach(() => vi.restoreAllMocks())

  it('线条过滤非法点，并支持闭合填充和完整线型', async () => {
    const canvas = new MockCanvas()
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), dpr: 1 })
    await poster.draw([
      { type: 'line', points: [] },
      {
        type: 'line',
        points: [[0, 0], [({ parentWidth }) => parentWidth, 0], [100, 50]],
        closePath: true,
        backgroundColor: '#fff',
        lineWidth: 2,
        lineDash: [2, 3],
        lineDashOffset: 1,
        lineCap: 'round',
        lineJoin: 'bevel',
        miterLimit: 4,
      },
    ])
    expect(error).toHaveBeenCalledOnce()
    expect(canvas.context.closePath).toHaveBeenCalled()
    expect(canvas.context.fill).toHaveBeenCalled()
    expect(canvas.context.setLineDash).toHaveBeenCalledWith([2, 3])
  })

  it('图片支持自然尺寸、单边尺寸、右下定位、边框与纵向翻转', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), width: 300, height: 200, dpr: 1 })
    await poster.draw([
      { type: 'image', src: 'mock://natural' },
      { type: 'image', src: 'mock://height', height: 50, right: 10, bottom: 10 },
      { type: 'image', src: 'mock://width', width: 60, flipY: true, borderRadius: 5, border: { lineWidth: 2 } },
    ])
    expect(canvas.context.drawImage).toHaveBeenCalledTimes(3)
    expect(canvas.context.translate).toHaveBeenCalledWith(0, 30)
    expect(canvas.context.clip).toHaveBeenCalled()
    expect(canvas.context.stroke).toHaveBeenCalled()
  })

  it('图片加载失败不会中断后续元素绘制', async () => {
    const canvas = new MockCanvas()
    canvas.createImage.mockImplementation(() => { throw new Error('unsupported') })
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), dpr: 1 })
    await poster.draw([{ type: 'image', src: 'bad://image' }, rect()])
    expect(error).toHaveBeenCalledWith('bad://image 图片加载失败')
    expect(canvas.context.fill).toHaveBeenCalled()
  })

  it('图片缓存使用 20 项 LRU 上限', async () => {
    const canvas = new MockCanvas()
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), dpr: 1 })
    await poster.draw(Array.from({ length: 21 }, (_, index) => ({
      type: 'image' as const,
      src: `mock://lru-${index}`,
      width: 10,
      height: 10,
    })))
    await poster.draw([{ type: 'image', src: 'mock://lru-0', width: 10, height: 10 }])
    expect(canvas.createImage).toHaveBeenCalledTimes(22)
  })

  it('字体缓存按 adapter 隔离并限制为 20 项', async () => {
    const canvas = new MockCanvas()
    const loadFont = vi.fn(async () => undefined)
    const drawingAdapter = createMockDrawingAdapter(canvas)
    drawingAdapter.loadFont = loadFont
    const poster = new CanvasPoster({ node: canvas, drawingAdapter, dpr: 1 })
    await poster.draw(Array.from({ length: 21 }, (_, index) => ({
      type: 'text' as const,
      content: 'A',
      fontFamily: `Font${index}`,
      fontFamilySrc: `/font-${index}.woff2`,
    })))
    await poster.draw([{ type: 'text', content: 'A', fontFamily: 'Font0', fontFamilySrc: '/font-0.woff2' }])
    expect(loadFont).toHaveBeenCalledTimes(22)
  })

  it('文本支持右对齐、描边、背景和装饰线，并兼容缺失字体边界指标', async () => {
    const canvas = new MockCanvas()
    canvas.context.measureText.mockImplementation(text => ({ width: Array.from(text).length * 8 }))
    const poster = new CanvasPoster({ node: canvas, drawingAdapter: createMockDrawingAdapter(canvas), dpr: 1 })
    await poster.draw([{
      type: 'text',
      content: [{
        content: 'AB',
        fontSize: 20,
        textStyle: 'stroke',
        textDecoration: 'underline',
        textDecorationProps: { lineWidth: 2 },
        backgroundColor: '#eee',
      }],
      width: 100,
      textAlign: 'right',
    }])
    expect(canvas.context.strokeText).toHaveBeenCalled()
    expect(canvas.context.fillRect).toHaveBeenCalled()
    expect(canvas.context.moveTo).toHaveBeenCalled()
  })
})
