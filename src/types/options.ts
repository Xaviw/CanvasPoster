import type { CanvasContextLike, CanvasLike } from './canvas'
import type { CanvasPlatformAdapter } from './platform'

export interface PosterDebugOptions {
  lineWidth?: number
  lineColor?: string
}

export interface PosterOptions<TCanvas extends CanvasLike = CanvasLike> {
  /** Canvas 节点或选择器。小程序选择器需要适配器或可自动识别的宿主全局对象。 */
  node: TCanvas | string
  nodeWidth?: number
  nodeHeight?: number
  width?: number
  height?: number
  debug?: boolean | PosterDebugOptions
  dpr?: number
  adapter?: CanvasPlatformAdapter<TCanvas>
}

export interface PosterInstanceOptions<TCanvas extends CanvasLike = CanvasLike> {
  node: TCanvas
  ctx: CanvasContextLike
  nodeWidth: number
  nodeHeight: number
  width: number
  height: number
  debug: boolean | PosterDebugOptions
  dpr: number
  adapter?: CanvasPlatformAdapter<TCanvas>
}
