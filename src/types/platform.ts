import type { CanvasImageLike, CanvasLike } from './canvas'

export type MiniProgramPlatform = 'wechat' | 'qq' | 'douyin' | 'baidu' | 'alipay' | 'kuaishou' | 'jd' | 'xiaohongshu' | 'unknown'

export interface ResolvedCanvas<TCanvas extends CanvasLike = CanvasLike> {
  node: TCanvas
  width: number
  height: number
}

export interface ExportCanvasOptions {
  type: string
  quality: number
}

/**
 * 不同小程序宿主的能力归一化接口。
 *
 * 宿主 API 不兼容时只需实现该接口，绘制逻辑无需感知具体平台。
 */
export interface CanvasPlatformAdapter<TCanvas extends CanvasLike = CanvasLike> {
  readonly kind?: 'web' | 'miniprogram'
  readonly platform?: MiniProgramPlatform
  selectCanvas?: (selector: string, component?: unknown) => Promise<ResolvedCanvas<TCanvas>> | ResolvedCanvas<TCanvas>
  getPixelRatio?: () => number
  createImage?: (canvas: TCanvas) => CanvasImageLike
  loadFont?: (family: string, source: string) => Promise<unknown>
  exportCanvas?: (canvas: TCanvas, options: ExportCanvasOptions) => Promise<string>
  saveImage?: (filePath: string) => Promise<void>
}

export interface MiniProgramCallbackResult {
  tempFilePath?: string
  apFilePath?: string
  filePath?: string
  [key: string]: unknown
}

export interface MiniProgramApiLike {
  createSelectorQuery?: () => MiniProgramSelectorQueryLike
  getWindowInfo?: () => { pixelRatio?: number }
  getSystemInfoSync?: () => { pixelRatio?: number }
  canvasToTempFilePath?: (options: Record<string, unknown>, component?: unknown) => void
  saveImageToPhotosAlbum?: (options: Record<string, unknown>) => void
  saveImage?: (options: Record<string, unknown>) => void
  loadFontFace?: (options: Record<string, unknown>) => void
}

export interface MiniProgramSelectorQueryLike {
  in?: (component: unknown) => MiniProgramSelectorQueryLike
  select: (selector: string) => MiniProgramSelectorNodeLike
  exec: (callback?: (results: unknown[]) => void) => void
}

export interface MiniProgramSelectorNodeLike {
  fields: (fields: Record<string, boolean>, callback?: (result: any) => void) => MiniProgramSelectorQueryLike
}
