import { afterEach, describe, expect, it, vi } from 'vitest'
import { CanvasPoster, createMiniProgramDrawingAdapter, createMiniProgramExportAdapter, saveCanvasAsImage } from '../src/index'
import { detectMiniProgramRuntime } from '../src/miniprogram'
import type { MiniProgramApiLike, MiniProgramPlatform } from '../src/types/platform'
import { MockCanvas, rect } from './helpers/canvas'

describe('多小程序平台', () => {
  afterEach(() => vi.unstubAllGlobals())

  it.each([
    ['wx', 'wechat'],
    ['qq', 'qq'],
    ['tt', 'douyin'],
    ['swan', 'baidu'],
    ['my', 'alipay'],
    ['ks', 'kuaishou'],
    ['jd', 'jd'],
    ['xhs', 'xiaohongshu'],
  ] as const)('自动探测 %s 宿主', (globalName, platform) => {
    vi.stubGlobal(globalName, {})
    expect(detectMiniProgramRuntime()?.platform).toBe(platform)
  })

  it('通过宿主选择器获取 Canvas，并读取 DPR', async () => {
    const canvas = new MockCanvas()
    const api = createApi(canvas)
    const drawingAdapter = createMiniProgramDrawingAdapter(api, 'douyin')
    const poster = new CanvasPoster({ node: '#poster', drawingAdapter })
    await poster.draw([rect()])
    expect(canvas.width).toBe(600)
    expect(canvas.height).toBe(300)
    expect(canvas.context.scale).toHaveBeenCalledWith(2, 2)
  })

  it.each(['wechat', 'qq', 'douyin', 'baidu', 'kuaishou'] as MiniProgramPlatform[])(
    '%s 适配器导出图片并保存到相册',
    async (platform) => {
      const canvas = new MockCanvas()
      const api = createApi(canvas)
      const exportAdapter = createMiniProgramExportAdapter(api, platform)
      await expect(saveCanvasAsImage(canvas, { exportAdapter, type: 'image/jpeg', quality: 0.8 })).resolves.toBe('/tmp/poster.jpg')
      expect(api.canvasToTempFilePath).toHaveBeenCalledWith(expect.objectContaining({ fileType: 'jpg', quality: 0.8 }), undefined)
      expect(api.saveImageToPhotosAlbum).toHaveBeenCalledWith(expect.objectContaining({ filePath: '/tmp/poster.jpg' }))
    },
  )

  it('支付宝导出显式传递画布区域和目标尺寸', async () => {
    const canvas = new MockCanvas()
    const api = createApi(canvas)
    const exportAdapter = createMiniProgramExportAdapter(api, 'alipay')
    await saveCanvasAsImage(canvas, { exportAdapter, save: false })
    expect(api.canvasToTempFilePath).toHaveBeenCalledWith(expect.objectContaining({
      canvas,
      x: 0,
      y: 0,
      width: 300,
      height: 150,
      destWidth: 300,
      destHeight: 150,
    }), undefined)
  })

  it('支付宝式 saveImage 能力使用 url 保存', async () => {
    const canvas = new MockCanvas()
    const api = createApi(canvas)
    api.saveImageToPhotosAlbum = undefined
    api.saveImage = vi.fn((options: any) => options.success())
    const exportAdapter = createMiniProgramExportAdapter(api, 'alipay')
    await saveCanvasAsImage(canvas, { exportAdapter })
    expect(api.saveImage).toHaveBeenCalledWith(expect.objectContaining({ url: '/tmp/poster.jpg' }))
  })

  it('允许关闭相册保存，并在缺少导出能力时给出明确错误', async () => {
    const canvas = new MockCanvas()
    const api = createApi(canvas)
    const exportAdapter = createMiniProgramExportAdapter(api, 'baidu')
    await expect(saveCanvasAsImage(canvas, { exportAdapter, save: false })).resolves.toBe('/tmp/poster.jpg')
    expect(api.saveImageToPhotosAlbum).not.toHaveBeenCalled()

    const unsupported = createMiniProgramExportAdapter({}, 'unknown')
    await expect(saveCanvasAsImage(canvas, { exportAdapter: unsupported })).rejects.toThrow('canvasToTempFilePath')
  })

  it('自定义适配器可覆盖非标准宿主能力', async () => {
    const canvas = new MockCanvas()
    const resolveCanvas = vi.fn(() => ({ node: canvas, width: 100, height: 50, dpr: 4 }))
    const poster = new CanvasPoster({
      node: '.custom',
      drawingAdapter: {
        resolveCanvas,
        createImage: node => node.createImage(),
        loadFont: async () => undefined,
      },
    })
    await poster.draw([])
    expect(resolveCanvas).toHaveBeenCalledWith('.custom', undefined)
    expect(canvas.width).toBe(400)
  })

  it('字体加载失败时继续绘制', async () => {
    const canvas = new MockCanvas()
    const api = createApi(canvas)
    api.loadFontFace = vi.fn((options: any) => options.fail(new Error('font failed')))
    const poster = new CanvasPoster({
      node: canvas,
      drawingAdapter: createMiniProgramDrawingAdapter(api, 'wechat'),
      dpr: 1,
    })

    await expect(poster.draw([{
      type: 'text',
      content: 'A',
      fontFamily: 'FailedFont',
      fontFamilySrc: '/failed.ttf',
    }])).resolves.toBeUndefined()
    expect(canvas.context.fillText).toHaveBeenCalled()
  })
})

function createApi(canvas: MockCanvas): MiniProgramApiLike {
  const query: any = {
    in: vi.fn(() => query),
    select: vi.fn(() => ({
      fields: vi.fn((_fields: unknown, callback: (result: unknown) => void) => {
        callback({ node: canvas, width: 300, height: 150 })
        return query
      }),
    })),
    exec: vi.fn((callback?: (results: unknown[]) => void) => callback?.([])),
  }
  return {
    createSelectorQuery: vi.fn(() => query),
    getWindowInfo: vi.fn(() => ({ pixelRatio: 2 })),
    canvasToTempFilePath: vi.fn((options: any) => options.success({ tempFilePath: '/tmp/poster.jpg' })),
    saveImageToPhotosAlbum: vi.fn((options: any) => options.success()),
    loadFontFace: vi.fn((options: any) => options.success()),
  }
}
