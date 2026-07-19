import type { CanvasContextLike } from '../../types/canvas'
import type { PosterText } from '../../types/elements'
import { isFiniteNumber } from '../../utils/value'
import { measureGlyph, normalizeTextStyle } from './style'
import type { MeasuredGlyph, NormalizedTextStyle } from './style'

export interface TextRun extends MeasuredGlyph {
  content: string
  style: NormalizedTextStyle
}

export interface TextRow {
  runs: TextRun[]
  width: number
  top: number
  bottom: number
}

export interface TextLayout {
  rows: TextRow[]
  height: number
  width: number
  fullWidth: number
}

export function layoutText(text: PosterText, ctx: CanvasContextLike, maximumWidth: number): TextLayout {
  const baseStyle = normalizeTextStyle(text)
  const sourceRuns = Array.isArray(text.content) ? text.content : [{ content: text.content }]
  const runs = sourceRuns.map(run => ({ content: String(run.content ?? ''), style: normalizeTextStyle(run, baseStyle) }))
  const fullWidth = runs.reduce((total, run) => total + measureGlyph(ctx, run.content, run.style).width, 0)
  const maxWidth = isFiniteNumber(maximumWidth) && maximumWidth > 0 ? maximumWidth : Number.POSITIVE_INFINITY
  const rows: TextRow[] = []
  let current = emptyRow()

  for (const run of runs) {
    for (const content of splitGraphemes(run.content)) {
      let candidate = createCandidate(current, content, run.style, ctx)
      if (current.runs.length > 0 && candidate.width > maxWidth) {
        rows.push(current)
        current = emptyRow()
        candidate = createCandidate(current, content, run.style, ctx)
      }
      commitCandidate(current, candidate)
    }
  }
  if (current.runs.length)
    rows.push(current)

  const lineClamp = isFiniteNumber(text.lineClamp) && text.lineClamp > 0
    ? Math.floor(text.lineClamp)
    : Number.POSITIVE_INFINITY
  if (rows.length > lineClamp) {
    rows.length = lineClamp
    const lastRow = rows.at(-1)
    if (lastRow)
      applyEllipsis(lastRow, text.ellipsisContent ?? '...', ctx, maxWidth, baseStyle)
  }

  return {
    rows,
    fullWidth,
    height: rows.reduce((total, row) => total + row.top + row.bottom, 0),
    width: rows.reduce((maximum, row) => Math.max(maximum, row.width), 0),
  }
}

function applyEllipsis(
  row: TextRow,
  suffix: string,
  ctx: CanvasContextLike,
  maxWidth: number,
  baseStyle: NormalizedTextStyle,
): void {
  const style = row.runs.at(-1)?.style ?? baseStyle
  const suffixParts = splitGraphemes(suffix)
  while (suffixParts.length && measureGlyph(ctx, suffixParts.join(''), style).width > maxWidth)
    suffixParts.pop()

  const suffixContent = suffixParts.join('')
  if (!suffixContent)
    return

  let candidate = createCandidate(row, suffixContent, style, ctx)
  while (row.runs.length && candidate.width > maxWidth) {
    removeLastGrapheme(row, ctx)
    candidate = createCandidate(row, suffixContent, style, ctx)
  }
  commitCandidate(row, candidate)
}

function emptyRow(): TextRow {
  return { runs: [], width: 0, top: 0, bottom: 0 }
}

interface RunCandidate {
  run: TextRun
  replacesLast: boolean
  width: number
}

function createCandidate(
  row: TextRow,
  content: string,
  style: NormalizedTextStyle,
  ctx: CanvasContextLike,
): RunCandidate {
  const last = row.runs.at(-1)
  const replacesLast = last?.style === style
  const runContent = replacesLast ? `${last.content}${content}` : content
  const run = { content: runContent, style, ...measureGlyph(ctx, runContent, style) }
  return {
    run,
    replacesLast,
    width: row.width - (replacesLast ? last.width : 0) + run.width,
  }
}

function commitCandidate(row: TextRow, candidate: RunCandidate): void {
  if (candidate.replacesLast)
    row.runs[row.runs.length - 1] = candidate.run
  else
    row.runs.push(candidate.run)
  recalculateRow(row)
}

function removeLastGrapheme(row: TextRow, ctx: CanvasContextLike): void {
  const last = row.runs.at(-1)
  if (!last)
    return
  const parts = splitGraphemes(last.content)
  parts.pop()
  if (!parts.length) {
    row.runs.pop()
  }
  else {
    const content = parts.join('')
    row.runs[row.runs.length - 1] = { content, style: last.style, ...measureGlyph(ctx, content, last.style) }
  }
  recalculateRow(row)
}

function recalculateRow(row: TextRow): void {
  row.width = 0
  row.top = 0
  row.bottom = 0
  for (const run of row.runs) {
    row.width += run.width
    row.top = Math.max(row.top, run.top)
    row.bottom = Math.max(row.bottom, run.bottom)
  }
}

function splitGraphemes(content: string): string[] {
  const Segmenter = (Intl as any).Segmenter
  if (Segmenter) {
    const segmenter = new Segmenter(undefined, { granularity: 'grapheme' })
    return Array.from(segmenter.segment(content), (item: any) => item.segment)
  }
  return Array.from(content)
}
