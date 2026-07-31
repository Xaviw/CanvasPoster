import type { CanvasImageLike, CanvasLike } from './canvas'

export type MiniProgramPlatform = 'wechat' | 'qq' | 'douyin' | 'baidu' | 'alipay' | 'kuaishou' | 'jd' | 'xiaohongshu' | 'unknown'

export interface ResolvedDrawingCanvas<TCanvas extends CanvasLike = CanvasLike> {
  node: TCanvas
  width: number
  height: number
  dpr: number
}

export interface DrawingPlatformAdapter<TCanvas extends CanvasLike = CanvasLike> {
  resolveCanvas: (input: TCanvas | string, component?: unknown) => Promise<ResolvedDrawingCanvas<TCanvas>> | ResolvedDrawingCanvas<TCanvas>
  createImage: (canvas: TCanvas) => CanvasImageLike
  setImageSource?: (image: CanvasImageLike, source: string) => void
  loadFont: (family: string, source: string) => Promise<unknown>
  strictResourceLoading?: boolean
}

export interface PlatformExportOptions {
  type: string
  quality: number
  fileName?: string
  save: boolean
  revokeDelay: number | false
}

export interface ExportPlatformAdapter<TCanvas extends CanvasLike = CanvasLike> {
  exportCanvas: (canvas: TCanvas, options: PlatformExportOptions) => Promise<string>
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
