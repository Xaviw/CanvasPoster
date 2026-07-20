import type { CanvasContextLike, CanvasLike } from './canvas'
import type { ElementHandler, ElementHandlers, PosterElement } from './elements'
import type { DrawingPlatformAdapter } from './platform'

type ElementHandlerConfig<THandler> = THandler extends ElementHandler<infer TConfig, any> ? TConfig : never

type MismatchedElementHandlerKeys<THandlers> = {
  [Type in keyof THandlers]: ElementHandlerConfig<THandlers[Type]> extends { type: Type } ? never : Type
}[keyof THandlers]

type ValidElementHandlers<THandlers> = Extract<keyof THandlers, PosterElement['type']> extends never
  ? MismatchedElementHandlerKeys<THandlers> extends never ? unknown : never
  : never

export interface PosterDebugOptions {
  lineWidth?: number
  lineColor?: string
}

export interface PosterOptions<
  TCanvas extends CanvasLike = CanvasLike,
  TElements extends ElementHandlers<TCanvas> = {},
> {
  /** Canvas 节点或选择器。小程序选择器需要适配器或可自动识别的宿主全局对象。 */
  node: TCanvas | string
  nodeWidth?: number
  nodeHeight?: number
  width?: number
  height?: number
  debug?: boolean | PosterDebugOptions
  dpr?: number
  drawingAdapter: DrawingPlatformAdapter<TCanvas>
  elements?: TElements & ValidElementHandlers<TElements>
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
  drawingAdapter: DrawingPlatformAdapter<TCanvas>
}
