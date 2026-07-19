import type { CanvasContextLike, CanvasPaint, CanvasTextBaselineLike, TextMetricsLike } from '../../types/canvas'
import type { PosterBorder, PosterTextCommonOptions } from '../../types/elements'
import { applyBorderStyle, applyShadow, setPaint } from '../../utils/context'
import { isFiniteNumber } from '../../utils/value'

export interface NormalizedTextStyle {
  fontSize: number
  fontFamily: string
  fontWeight: NonNullable<PosterTextCommonOptions['fontWeight']>
  fontStyle: NonNullable<PosterTextCommonOptions['fontStyle']>
  lineHeight: NonNullable<PosterTextCommonOptions['lineHeight']>
  color: CanvasPaint
  textBaseline: CanvasTextBaselineLike
  letterSpacing: number | undefined
  wordSpacing: number | undefined
  textDecoration: PosterTextCommonOptions['textDecoration'] | undefined
  textDecorationProps: PosterBorder
  textStyle: NonNullable<PosterTextCommonOptions['textStyle']>
  strokeProps: Omit<PosterBorder, 'lineColor'>
  backgroundColor: CanvasPaint | undefined
  shadowBlur: number | undefined
  shadowColor: string | undefined
  shadowOffsetX: number | undefined
  shadowOffsetY: number | undefined
}

export interface MeasuredGlyph {
  width: number
  ascent: number
  descent: number
  top: number
  bottom: number
}

export function normalizeTextStyle(
  value: Partial<Omit<PosterTextCommonOptions, 'content'>>,
  base?: NormalizedTextStyle,
): NormalizedTextStyle {
  return {
    fontSize: validPositive(value.fontSize) ?? base?.fontSize ?? 16,
    fontFamily: value.fontFamily || base?.fontFamily || 'sans-serif',
    fontWeight: value.fontWeight ?? base?.fontWeight ?? 'normal',
    fontStyle: value.fontStyle ?? base?.fontStyle ?? 'normal',
    lineHeight: validLineHeight(value.lineHeight) ?? base?.lineHeight ?? (height => height * 1.2),
    color: value.color ?? base?.color ?? '#000000',
    textBaseline: value.textBaseline ?? base?.textBaseline ?? 'alphabetic',
    letterSpacing: value.letterSpacing ?? base?.letterSpacing,
    wordSpacing: value.wordSpacing ?? base?.wordSpacing,
    textDecoration: value.textDecoration ?? base?.textDecoration,
    textDecorationProps: value.textDecorationProps ?? base?.textDecorationProps ?? {},
    textStyle: value.textStyle ?? base?.textStyle ?? 'fill',
    strokeProps: value.strokeProps ?? base?.strokeProps ?? {},
    backgroundColor: value.backgroundColor ?? base?.backgroundColor,
    shadowBlur: value.shadowBlur ?? base?.shadowBlur,
    shadowColor: value.shadowColor ?? base?.shadowColor,
    shadowOffsetX: value.shadowOffsetX ?? base?.shadowOffsetX,
    shadowOffsetY: value.shadowOffsetY ?? base?.shadowOffsetY,
  }
}

export function applyTextStyle(ctx: CanvasContextLike, style: NormalizedTextStyle): void {
  ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize}px '${style.fontFamily}'`
  ctx.textBaseline = style.textBaseline
  if ('letterSpacing' in ctx && isFiniteNumber(style.letterSpacing))
    ctx.letterSpacing = `${style.letterSpacing}px`
  if ('wordSpacing' in ctx && isFiniteNumber(style.wordSpacing))
    ctx.wordSpacing = `${style.wordSpacing}px`
  setPaint(ctx, 'fillStyle', style.color)
  setPaint(ctx, 'strokeStyle', style.color)
  applyBorderStyle(ctx, style.strokeProps)
  applyShadow(ctx, style)
}

export function measureGlyph(ctx: CanvasContextLike, content: string, style: NormalizedTextStyle): MeasuredGlyph {
  ctx.save()
  applyTextStyle(ctx, style)
  const metrics = ctx.measureText(content)
  ctx.restore()
  const ascent = metric(metrics, 'fontBoundingBoxAscent', 'actualBoundingBoxAscent') ?? style.fontSize * 0.8
  const descent = metric(metrics, 'fontBoundingBoxDescent', 'actualBoundingBoxDescent') ?? style.fontSize * 0.2
  const fontHeight = ascent + descent
  const requestedLineHeight = typeof style.lineHeight === 'function' ? style.lineHeight(fontHeight) : style.lineHeight
  const lineHeight = validPositive(requestedLineHeight) ?? fontHeight * 1.2
  const extra = Math.max(0, lineHeight - fontHeight) / 2
  return { width: metrics.width, ascent, descent, top: ascent + extra, bottom: descent + extra }
}

function metric(metrics: TextMetricsLike, primary: keyof TextMetricsLike, fallback: keyof TextMetricsLike): number | undefined {
  const value = metrics[primary] ?? metrics[fallback]
  return isFiniteNumber(value) && value >= 0 ? value : undefined
}

function validPositive(value: unknown): number | undefined {
  return isFiniteNumber(value) && value > 0 ? value : undefined
}

function validLineHeight(value: unknown): NormalizedTextStyle['lineHeight'] | undefined {
  return typeof value === 'function' || validPositive(value) !== undefined
    ? value as NormalizedTextStyle['lineHeight']
    : undefined
}
