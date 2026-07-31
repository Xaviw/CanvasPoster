import type { CanvasLike } from '../types/canvas'
import type { DrawingPlatformAdapter, ExportPlatformAdapter, MiniProgramApiLike, MiniProgramCallbackResult, MiniProgramPlatform } from '../types/platform'
import { positiveNumber } from '../utils/value'

const GLOBAL_PLATFORM_NAMES = [
  ['wx', 'wechat'],
  ['qq', 'qq'],
  ['tt', 'douyin'],
  ['swan', 'baidu'],
  ['my', 'alipay'],
  ['ks', 'kuaishou'],
  ['jd', 'jd'],
  ['xhs', 'xiaohongshu'],
] as const

interface MiniProgramHostStrategy {
  createExportOptions: <TCanvas extends CanvasLike>(canvas: TCanvas, options: { type: string, quality: number }) => Record<string, unknown>
}

const wechatLikeStrategy: MiniProgramHostStrategy = {
  createExportOptions(canvas, options) {
    return {
      canvas,
      fileType: options.type === 'image/jpeg' ? 'jpg' : 'png',
      quality: options.quality,
    }
  },
}

const alipayStrategy: MiniProgramHostStrategy = {
  createExportOptions(canvas, options) {
    // 支付宝要求显式给出导出区域和目标尺寸，不能依赖微信 API 的可选默认值。
    return {
      ...wechatLikeStrategy.createExportOptions(canvas, options),
      x: 0,
      y: 0,
      width: canvas.width,
      height: canvas.height,
      destWidth: canvas.width,
      destHeight: canvas.height,
    }
  },
}

const HOST_STRATEGIES: Partial<Record<MiniProgramPlatform, MiniProgramHostStrategy>> = {
  alipay: alipayStrategy,
}

export function detectMiniProgramRuntime(): { api: MiniProgramApiLike, platform: MiniProgramPlatform } | undefined {
  const globals = globalThis as Record<string, unknown>
  for (const [globalName, platform] of GLOBAL_PLATFORM_NAMES) {
    const api = globals[globalName]
    if (api && typeof api === 'object')
      return { api: api as MiniProgramApiLike, platform }
  }
  return undefined
}

export function createMiniProgramDrawingAdapter<TCanvas extends CanvasLike = CanvasLike>(
  api: MiniProgramApiLike,
  platform: MiniProgramPlatform = 'unknown',
): DrawingPlatformAdapter<TCanvas> {
  return {
    async resolveCanvas(input, component) {
      const resolved = typeof input === 'string'
        ? await new Promise<{ node: TCanvas, width: number, height: number }>((resolve, reject) => {
            if (!api.createSelectorQuery)
              return reject(new Error(`${platform} 小程序不支持 createSelectorQuery`))
            const query = api.createSelectorQuery()
            const scopedQuery = component && query.in ? query.in(component) : query
            let settled = false
            scopedQuery.select(input).fields({ node: true, size: true }, (result) => {
              settled = true
              if (!result?.node)
                reject(new Error(`未获取到 ${input} 节点`))
              else
                resolve({ node: result.node as TCanvas, width: result.width ?? 0, height: result.height ?? 0 })
            }).exec((results) => {
              // 部分宿主只在 exec 回调返回查询结果。
              if (settled)
                return
              const result = results?.[0] as any
              if (!result?.node)
                reject(new Error(`未获取到 ${input} 节点`))
              else
                resolve({ node: result.node as TCanvas, width: result.width ?? 0, height: result.height ?? 0 })
            })
          })
        : { node: input, width: input.width, height: input.height }
      const info = api.getWindowInfo?.() ?? api.getSystemInfoSync?.()
      return { ...resolved, dpr: positiveNumber(info?.pixelRatio) ?? 1 }
    },
    createImage(canvas) {
      if (!canvas.createImage)
        throw new Error(`${platform} 小程序 Canvas 节点不支持 createImage`)
      return canvas.createImage()
    },
    loadFont(family, source) {
      return callbackApi<void>((success, fail) => {
        if (!api.loadFontFace)
          return success(undefined)
        api.loadFontFace({
          family,
          source: `url("${source}")`,
          global: true,
          scopes: ['webview', 'native', 'skyline'],
          success,
          fail,
        })
      })
    },
  }
}

export function createMiniProgramExportAdapter<TCanvas extends CanvasLike = CanvasLike>(
  api: MiniProgramApiLike,
  platform: MiniProgramPlatform = 'unknown',
): ExportPlatformAdapter<TCanvas> {
  const strategy = HOST_STRATEGIES[platform] ?? wechatLikeStrategy
  return {
    async exportCanvas(canvas, options) {
      const path = await callbackApi<string>((success, fail) => {
        if (!api.canvasToTempFilePath)
          return fail(new Error(`${platform} 小程序不支持 canvasToTempFilePath`))
        api.canvasToTempFilePath({
          ...strategy.createExportOptions(canvas, options),
          success: (result: MiniProgramCallbackResult) => {
            const path = result.tempFilePath ?? result.apFilePath ?? result.filePath
            if (path)
              success(path)
            else
              fail(new Error('Canvas 导出结果中没有文件路径'))
          },
          fail,
        }, undefined)
      })
      if (options.save) {
        await callbackApi<void>((success, fail) => {
          if (api.saveImageToPhotosAlbum) {
            api.saveImageToPhotosAlbum({ filePath: path, success, fail })
          }
          else if (api.saveImage) {
            api.saveImage({ url: path, filePath: path, success, fail })
          }
          else {
            fail(new Error(`${platform} 小程序不支持保存图片到相册`))
          }
        })
      }
      return path
    },
  }
}

function callbackApi<T>(invoke: (resolve: (value: T) => void, reject: (reason: unknown) => void) => void): Promise<T> {
  return new Promise<T>((resolve, reject) => invoke(resolve, reject))
}
