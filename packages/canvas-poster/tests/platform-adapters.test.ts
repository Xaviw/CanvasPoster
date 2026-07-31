import { afterEach, describe, expect, it, vi } from 'vitest'
import { CanvasPoster, createBrowserDrawingAdapter, createBrowserExportAdapter, createMiniProgramDrawingAdapter, createMiniProgramExportAdapter, saveCanvasAsImage } from '../src/index'
import { CanvasPoster as WebCanvasPoster, saveCanvasAsImage as saveWebCanvasAsImage } from '../src/web'
import { CanvasPoster as MiniProgramCanvasPoster, saveCanvasAsImage as saveMiniProgramCanvasAsImage } from '../src/miniprogram'
import type { DrawingPlatformAdapter, ExportPlatformAdapter } from '../src/index'
import type { MiniProgramApiLike } from '../src/index'
import { MockCanvas, MockImage } from './helpers/canvas'

describe('平台 adapter contract', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('通用入口要求显式提供绘制 adapter', async () => {
    const poster = new CanvasPoster({ node: new MockCanvas() } as any)

    await expect(poster.draw([])).rejects.toThrow('drawingAdapter')
  })

  it('通用入口通过导出 adapter 执行导出工作流', async () => {
    const canvas = new MockCanvas()
    const exportCanvas = vi.fn(async () => 'custom://poster.jpg')
    const exportAdapter: ExportPlatformAdapter<MockCanvas> = { exportCanvas }

    await expect(saveCanvasAsImage(canvas, {
      exportAdapter,
      type: 'image/jpeg',
      quality: 0.8,
      fileName: 'poster.jpg',
      save: false,
      revokeDelay: false,
    })).resolves.toBe('custom://poster.jpg')
    expect(exportCanvas).toHaveBeenCalledWith(canvas, {
      type: 'image/jpeg',
      quality: 0.8,
      fileName: 'poster.jpg',
      save: false,
      revokeDelay: false,
    })
  })

  it('通用入口要求显式提供导出 adapter', async () => {
    await expect(saveCanvasAsImage(new MockCanvas(), {} as any)).rejects.toThrow('exportAdapter')
  })

  it('浏览器导出 adapter 导出 Canvas 并触发下载', async () => {
    const canvas = new MockCanvas()
    const click = vi.fn()
    vi.stubGlobal('document', { createElement: () => ({ click, href: '', download: '' }) })

    await expect(saveCanvasAsImage(canvas, {
      exportAdapter: createBrowserExportAdapter(),
      fileName: 'poster.png',
    })).resolves.toBe('data:image/png;base64,mock')
    expect(click).toHaveBeenCalledOnce()
    expect(canvas.toDataURL).toHaveBeenCalledWith('image/png', 1)
  })

  it('小程序导出 adapter 导出并保存图片', async () => {
    const canvas = new MockCanvas()
    const saveImageToPhotosAlbum = vi.fn((options: any) => options.success())
    const api: MiniProgramApiLike = {
      canvasToTempFilePath: vi.fn((options: any) => options.success({ tempFilePath: '/tmp/poster.png' })),
      saveImageToPhotosAlbum,
    }

    await expect(saveCanvasAsImage(canvas, {
      exportAdapter: createMiniProgramExportAdapter(api, 'wechat'),
    })).resolves.toBe('/tmp/poster.png')
    expect(saveImageToPhotosAlbum).toHaveBeenCalledWith(expect.objectContaining({ filePath: '/tmp/poster.png' }))
  })

  it('通用入口通过绘制 adapter 解析 Canvas 默认信息', async () => {
    const canvas = new MockCanvas()
    const scope = {}
    const resolveCanvas = vi.fn(() => ({ node: canvas, width: 120, height: 60, dpr: 3 }))
    const drawingAdapter: DrawingPlatformAdapter<MockCanvas> = {
      resolveCanvas,
      createImage: node => node.createImage(),
      loadFont: async () => undefined,
    }
    const poster = new CanvasPoster({ node: '#poster', drawingAdapter }, scope)

    await poster.draw([])

    expect(resolveCanvas).toHaveBeenCalledWith('#poster', scope)
    expect(canvas.width).toBe(360)
    expect(canvas.height).toBe(180)
    expect(canvas.context.scale).toHaveBeenCalledWith(3, 3)
  })

  it('图片仅通过绘制 adapter 创建', async () => {
    const canvas = new MockCanvas()
    canvas.createImage.mockImplementation(() => { throw new Error('不应调用 Canvas.createImage') })
    const createImage = vi.fn(() => new MockImage())
    const drawingAdapter: DrawingPlatformAdapter<MockCanvas> = {
      resolveCanvas: () => ({ node: canvas, width: 300, height: 150, dpr: 1 }),
      createImage,
      loadFont: async () => undefined,
    }
    const poster = new CanvasPoster({ node: canvas, drawingAdapter })

    await poster.draw([{ type: 'image', src: 'poster.png', width: 100, height: 50 }])

    expect(createImage).toHaveBeenCalledWith(canvas)
    expect(canvas.context.drawImage).toHaveBeenCalledOnce()
  })

  it('字体仅通过绘制 adapter 加载', async () => {
    const canvas = new MockCanvas()
    const loadFont = vi.fn(async () => undefined)
    const drawingAdapter: DrawingPlatformAdapter<MockCanvas> = {
      resolveCanvas: () => ({ node: canvas, width: 300, height: 150, dpr: 1 }),
      createImage: () => new MockImage(),
      loadFont,
    }
    const poster = new CanvasPoster({ node: canvas, drawingAdapter })

    await poster.draw([{
      type: 'text',
      content: 'CanvasPoster',
      fontFamily: 'Poster',
      fontFamilySrc: '/poster.woff2',
    }])

    expect(loadFont).toHaveBeenCalledWith('Poster', '/poster.woff2')
  })

  it('浏览器绘制 adapter 解析选择器、显示尺寸与 DPR', async () => {
    const canvas = new MockCanvas()
    canvas.clientWidth = 240
    canvas.clientHeight = 120
    vi.stubGlobal('devicePixelRatio', 2.5)
    vi.stubGlobal('document', { querySelector: () => canvas })

    expect(await createBrowserDrawingAdapter().resolveCanvas('#poster')).toEqual({
      node: canvas,
      width: 240,
      height: 120,
      dpr: 2.5,
    })
  })

  it('小程序绘制 adapter 解析宿主选择器与 DPR', async () => {
    const canvas = new MockCanvas()
    const scope = {}
    const query: any = {
      in: vi.fn(() => query),
      select: vi.fn(() => ({
        fields: vi.fn((_fields: unknown, callback: (result: unknown) => void) => {
          callback({ node: canvas, width: 120, height: 60 })
          return query
        }),
      })),
      exec: vi.fn(),
    }
    const api: MiniProgramApiLike = {
      createSelectorQuery: () => query,
      getWindowInfo: () => ({ pixelRatio: 3 }),
    }

    expect(await createMiniProgramDrawingAdapter(api, 'douyin').resolveCanvas('#poster', scope)).toEqual({
      node: canvas,
      width: 120,
      height: 60,
      dpr: 3,
    })
    expect(query.in).toHaveBeenCalledWith(scope)
  })

  it('Web 入口注入默认绘制 adapter', async () => {
    const canvas = new MockCanvas()
    const inspectAdapter = vi.fn(({ drawingAdapter }) => {
      expect(drawingAdapter).toBeDefined()
    })

    await new WebCanvasPoster({ node: canvas as any, dpr: 1 }).draw([inspectAdapter])

    expect(inspectAdapter).toHaveBeenCalledOnce()
  })

  it('Web 入口保留核心参数校验', async () => {
    const poster = new WebCanvasPoster(null as any)

    await expect(poster.draw([])).rejects.toThrow('参数错误')
  })

  it('Web 入口注入默认导出 adapter', async () => {
    const canvas = new MockCanvas()
    const click = vi.fn()
    vi.stubGlobal('document', { createElement: () => ({ click, href: '', download: '' }) })

    await expect(saveWebCanvasAsImage(canvas as any)).resolves.toBe('data:image/png;base64,mock')
    expect(click).toHaveBeenCalledOnce()
  })

  it('小程序入口探测宿主并注入默认绘制 adapter', async () => {
    const canvas = new MockCanvas()
    const query: any = {
      select: vi.fn(() => ({
        fields: vi.fn((_fields: unknown, callback: (result: unknown) => void) => {
          callback({ node: canvas, width: 120, height: 60 })
          return query
        }),
      })),
      exec: vi.fn(),
    }
    vi.stubGlobal('tt', {
      createSelectorQuery: () => query,
      getWindowInfo: () => ({ pixelRatio: 2 }),
    })
    const inspectAdapter = vi.fn(({ drawingAdapter }) => {
      expect(drawingAdapter).toBeDefined()
    })

    await new MiniProgramCanvasPoster({ node: '#poster' }).draw([inspectAdapter])

    expect(inspectAdapter).toHaveBeenCalledOnce()
    expect(canvas.width).toBe(240)
  })

  it('小程序入口保留核心参数校验', async () => {
    const poster = new MiniProgramCanvasPoster(null as any)

    await expect(poster.draw([])).rejects.toThrow('参数错误')
  })

  it('小程序入口探测宿主并注入默认导出 adapter', async () => {
    const canvas = new MockCanvas()
    const saveImageToPhotosAlbum = vi.fn((options: any) => options.success())
    vi.stubGlobal('wx', {
      canvasToTempFilePath: (options: any) => options.success({ tempFilePath: '/tmp/poster.png' }),
      saveImageToPhotosAlbum,
    })

    await expect(saveMiniProgramCanvasAsImage(canvas)).resolves.toBe('/tmp/poster.png')
    expect(saveImageToPhotosAlbum).toHaveBeenCalledOnce()
  })
})
