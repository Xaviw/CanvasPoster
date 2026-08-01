import type { CanvasLike, CanvasPaint, CanvasTextBaselineLike, ElementBox, PosterPointerEvent } from './canvas'
import type { PosterInstanceOptions } from './options'

export type MaybePromise<T> = T | Promise<T>

export interface ElementPlan {
  box: ElementBox
  render: () => void
}

export type ElementHandler<
  TConfig extends { type: string },
  TCanvas extends CanvasLike = CanvasLike,
> = (
  config: TConfig,
  parent: ElementBox,
  options: PosterInstanceOptions<TCanvas>,
) => MaybePromise<ElementPlan>

export type ElementHandlers<TCanvas extends CanvasLike = CanvasLike> = Record<string, ElementHandler<any, TCanvas>>

export interface ParentSizeContext {
  parentWidth: number
  parentHeight: number
}

export interface PositionContext extends ParentSizeContext {
  intrinsicWidth: number
  intrinsicHeight: number
}

export interface BoxContext extends ParentSizeContext {
  boxWidth: number
  boxHeight: number
}

export type ParentValue = number | ((size: ParentSizeContext) => number)
export type PositionValue = number | ((size: PositionContext) => number)
export type BoxValue = number | ((size: BoxContext) => number)

export interface PosterElementOptions<
  TEvent extends PosterPointerEvent = PosterPointerEvent,
  TCanvas extends CanvasLike = CanvasLike,
> {
  id?: string
  relativeTo?: string
  onClick?: (this: this, event: TEvent, options: PosterInstanceOptions<TCanvas>) => void
  globalAlpha?: number
  rotate?: number
}

export interface PosterPositionOptions {
  width?: PositionValue
  height?: PositionValue
  top?: PositionValue
  right?: PositionValue
  bottom?: PositionValue
  left?: PositionValue
}

export interface PosterShadowOptions {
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

export interface PosterTextCommonOptions extends PosterShadowOptions {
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
}

export interface PosterText<
  TEvent extends PosterPointerEvent = PosterPointerEvent,
  TCanvas extends CanvasLike = CanvasLike,
> extends Omit<PosterTextCommonOptions, 'content'>, PosterElementOptions<TEvent, TCanvas>, PosterPositionOptions {
  type: 'text'
  content: string | PosterTextCommonOptions[]
  lineClamp?: number
  ellipsisContent?: string
  textAlign?: 'left' | 'center' | 'right'
}

export interface PosterImage<
  TEvent extends PosterPointerEvent = PosterPointerEvent,
  TCanvas extends CanvasLike = CanvasLike,
> extends PosterElementOptions<TEvent, TCanvas>, PosterPositionOptions, PosterShadowOptions {
  type: 'image'
  src: string
  sourceX?: PositionValue
  sourceY?: PositionValue
  sourceWidth?: PositionValue
  sourceHeight?: PositionValue
  mode?: 'scaleToFill' | 'aspectFill' | 'aspectFit'
  flipX?: boolean
  flipY?: boolean
  border?: PosterBorder
  borderRadius?: BoxValue
}

export interface PosterRect<
  TEvent extends PosterPointerEvent = PosterPointerEvent,
  TCanvas extends CanvasLike = CanvasLike,
> extends PosterElementOptions<TEvent, TCanvas>, PosterPositionOptions, PosterShadowOptions {
  type: 'rect'
  border?: PosterBorder
  backgroundColor?: CanvasPaint
  borderRadius?: BoxValue
}

export interface PosterEllipse<
  TEvent extends PosterPointerEvent = PosterPointerEvent,
  TCanvas extends CanvasLike = CanvasLike,
> extends PosterElementOptions<TEvent, TCanvas>, PosterPositionOptions, PosterShadowOptions {
  type: 'ellipse'
  border?: PosterBorder
  backgroundColor?: CanvasPaint
}

export interface PosterLine<
  TEvent extends PosterPointerEvent = PosterPointerEvent,
  TCanvas extends CanvasLike = CanvasLike,
> extends PosterElementOptions<TEvent, TCanvas>, PosterShadowOptions {
  type: 'line'
  points: [ParentValue, ParentValue][]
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

export type PosterCurvePoint = [ParentValue, ParentValue]

export interface PosterQuadraticCurveSegment {
  type: 'quadratic'
  control: PosterCurvePoint
  end: PosterCurvePoint
}

export interface PosterCubicCurveSegment {
  type: 'cubic'
  control1: PosterCurvePoint
  control2: PosterCurvePoint
  end: PosterCurvePoint
}

export type PosterCurveSegment = PosterQuadraticCurveSegment | PosterCubicCurveSegment

export interface PosterCurve<
  TEvent extends PosterPointerEvent = PosterPointerEvent,
  TCanvas extends CanvasLike = CanvasLike,
> extends PosterElementOptions<TEvent, TCanvas>, PosterShadowOptions {
  type: 'curve'
  start: PosterCurvePoint
  segments: PosterCurveSegment[]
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
> = PosterText<TEvent, TCanvas> | PosterImage<TEvent, TCanvas> | PosterRect<TEvent, TCanvas> | PosterEllipse<TEvent, TCanvas> | PosterLine<TEvent, TCanvas> | PosterCurve<TEvent, TCanvas>
export type PosterRenderFunction<TCanvas extends CanvasLike = CanvasLike> = (options: PosterInstanceOptions<TCanvas>) => MaybePromise<void>
export type PosterElements<
  TCanvas extends CanvasLike = CanvasLike,
  TEvent extends PosterPointerEvent = PosterPointerEvent,
  TCustomElement = never,
> = Array<PosterElement<TEvent, TCanvas> | TCustomElement | PosterRenderFunction<TCanvas>>
