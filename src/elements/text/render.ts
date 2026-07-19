import type { CanvasContextLike } from '../../types/canvas'
import type { PosterText } from '../../types/elements'
import { applyBorderStyle, setPaint } from '../../utils/context'
import type { TextLayout, TextRow } from './layout'
import { applyTextStyle } from './style'

export function renderTextLayout(
  text: PosterText,
  layout: TextLayout,
  options: { ctx: CanvasContextLike, x: number, y: number, width: number },
): void {
  const { ctx, x, y, width } = options
  let rowTop = y
  for (const row of layout.rows) {
    const rowX = x + alignmentOffset(text.textAlign, width, row.width)
    renderRow(ctx, row, rowX, rowTop)
    rowTop += row.top + row.bottom
  }
}

function renderRow(ctx: CanvasContextLike, row: TextRow, startX: number, rowTop: number): void {
  let x = startX
  for (const run of row.runs) {
    const { style } = run
    const baseline = baselinePosition(style.textBaseline, rowTop, row.top, row.bottom)
    if (style.backgroundColor !== undefined) {
      ctx.save()
      setPaint(ctx, 'fillStyle', style.backgroundColor)
      ctx.fillRect(x, rowTop, run.width, row.top + row.bottom)
      ctx.restore()
    }

    ctx.save()
    applyTextStyle(ctx, style)
    if (style.textStyle === 'stroke')
      ctx.strokeText(run.content, x, baseline)
    else
      ctx.fillText(run.content, x, baseline)
    renderDecoration(ctx, run, x, baseline)
    ctx.restore()
    x += run.width
  }
}

function renderDecoration(ctx: CanvasContextLike, run: TextRow['runs'][number], x: number, baseline: number): void {
  const { style } = run
  if (!style.textDecoration)
    return
  const offset = style.textDecoration === 'overline'
    ? -run.ascent
    : style.textDecoration === 'line-through'
      ? (run.descent - run.ascent) / 2
      : run.descent
  ctx.beginPath()
  applyBorderStyle(ctx, {
    ...style.textDecorationProps,
    lineColor: style.textDecorationProps.lineColor ?? style.color,
  })
  ctx.moveTo(x, baseline + offset)
  ctx.lineTo(x + run.width, baseline + offset)
  ctx.stroke()
}

function alignmentOffset(alignment: PosterText['textAlign'], width: number, rowWidth: number): number {
  if (alignment === 'center')
    return (width - rowWidth) / 2
  if (alignment === 'right')
    return width - rowWidth
  return 0
}

function baselinePosition(baseline: import('../../types/canvas').CanvasTextBaselineLike, top: number, ascent: number, descent: number): number {
  if (baseline === 'top' || baseline === 'hanging')
    return top
  if (baseline === 'middle')
    return top + (ascent + descent) / 2
  if (baseline === 'bottom' || baseline === 'ideographic')
    return top + ascent + descent
  return top + ascent
}
