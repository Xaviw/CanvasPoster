import type { CanvasLike, CanvasPaint, CanvasTextBaselineLike, PosterPointerEvent } from './canvas'
import type { PosterInstanceOptions } from './options'

export type MaybePromise<T> = T | Promise<T>
export type ValueByContainer = number | ((size: { containerWidth: number, containerHeight: number }) => number)
export type ValueByContainerAndSelf = number | ((size: { containerWidth: number, containerHeight: number, selfWidth: number, selfHeight: number }) => number)

export interface PosterElementCommonOptions<
  TEvent extends PosterPointerEvent = PosterPointerEvent,
  TCanvas extends CanvasLike = CanvasLike,
> {
  id?: string
  relativeTo?: string
  onClick?: (this: PosterElement<TEvent, TCanvas>, event: TEvent, options: PosterInstanceOptions<TCanvas>) => void
  width?: ValueByContainer
  height?: ValueByContainer
  top?: ValueByContainer
  right?: ValueByContainer
  bottom?: ValueByContainer
  left?: ValueByContainer
  globalAlpha?: number
  rotate?: number
  shadowOffsetX?: number
  shadowOffsetY?: number
  shadowBlur?: number
  shadowColor?: string
}

export interface PosterBorder {
  lineWidth?: number
  lineColor?: CanvasPaint
  lineDash?: number[]
  lineDashOffset?: number
  lineCap?: 'butt' | 'round' | 'square'
  lineJoin?: 'round' | 'bevel' | 'miter'
  miterLimit?: number
}

export interface PosterTextCommonOptions {
  content: string
  lineHeight?: number | ((fontHeight: number) => number)
  fontSize?: number
  fontFamily?: string
  fontFamilySrc?: string
  fontWeight?: 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 'normal' | 'bold'
  color?: CanvasPaint
  textBaseline?: CanvasTextBaselineLike
  letterSpacing?: number
  wordSpacing?: number
  fontStyle?: 'normal' | 'italic'
  textDecoration?: 'underline' | 'overline' | 'line-through'
  textDecorationProps?: PosterBorder
  textStyle?: 'fill' | 'stroke'
  strokeProps?: Omit<PosterBorder, 'lineColor'>
  backgroundColor?: CanvasPaint
  shadowOffsetX?: number
  shadowOffsetY?: number
  shadowBlur?: number
  shadowColor?: string
}

export interface PosterText<
  TEvent extends PosterPointerEvent = PosterPointerEvent,
  TCanvas extends CanvasLike = CanvasLike,
> extends Omit<PosterTextCommonOptions, 'content'>, PosterElementCommonOptions<TEvent, TCanvas> {
  type: 'text'
  content: string | PosterTextCommonOptions[]
  lineClamp?: number
  ellipsisContent?: string
  textAlign?: 'left' | 'center' | 'right'
}

export interface PosterImage<
  TEvent extends PosterPointerEvent = PosterPointerEvent,
  TCanvas extends CanvasLike = CanvasLike,
> extends Omit<PosterElementCommonOptions<TEvent, TCanvas>, 'width' | 'height' | 'top' | 'right' | 'bottom' | 'left'> {
  type: 'image'
  src: string
  width?: ValueByContainerAndSelf
  height?: ValueByContainerAndSelf
  top?: ValueByContainerAndSelf
  right?: ValueByContainerAndSelf
  bottom?: ValueByContainerAndSelf
  left?: ValueByContainerAndSelf
  sourceX?: ValueByContainerAndSelf
  sourceY?: ValueByContainerAndSelf
  sourceWidth?: ValueByContainerAndSelf
  sourceHeight?: ValueByContainerAndSelf
  mode?: 'scaleToFill' | 'aspectFill' | 'aspectFit'
  flipX?: boolean
  flipY?: boolean
  border?: PosterBorder
  borderRadius?: ValueByContainerAndSelf
}

export interface PosterRect<
  TEvent extends PosterPointerEvent = PosterPointerEvent,
  TCanvas extends CanvasLike = CanvasLike,
> extends PosterElementCommonOptions<TEvent, TCanvas> {
  type: 'rect'
  border?: PosterBorder
  backgroundColor?: CanvasPaint
  borderRadius?: ValueByContainerAndSelf
}

export interface PosterLine<
  TEvent extends PosterPointerEvent = PosterPointerEvent,
  TCanvas extends CanvasLike = CanvasLike,
> extends Omit<PosterElementCommonOptions<TEvent, TCanvas>, 'width' | 'height' | 'top' | 'right' | 'bottom' | 'left'> {
  type: 'line'
  points: [ValueByContainer, ValueByContainer][]
  closePath?: boolean
  backgroundColor?: CanvasPaint
  lineWidth?: number
  lineColor?: CanvasPaint
  lineDash?: number[]
  lineDashOffset?: number
  lineCap?: 'butt' | 'round' | 'square'
  lineJoin?: 'round' | 'bevel' | 'miter'
  miterLimit?: number
}

export type PosterElement<
  TEvent extends PosterPointerEvent = PosterPointerEvent,
  TCanvas extends CanvasLike = CanvasLike,
> = PosterText<TEvent, TCanvas> | PosterImage<TEvent, TCanvas> | PosterRect<TEvent, TCanvas> | PosterLine<TEvent, TCanvas>
export type PosterRenderFunction<TCanvas extends CanvasLike = CanvasLike> = (options: PosterInstanceOptions<TCanvas>) => MaybePromise<void>
export type PosterElements<TCanvas extends CanvasLike = CanvasLike, TEvent extends PosterPointerEvent = PosterPointerEvent> = Array<PosterElement<TEvent, TCanvas> | PosterRenderFunction<TCanvas>>

export interface PosterElementRenderContext {
  ctx: import('./canvas').CanvasContextLike
  width: number
  height: number
}
