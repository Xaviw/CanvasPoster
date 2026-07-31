import type { CanvasContextLike, CanvasPaint, ElementBox } from '../types/canvas'
import type { PosterBorder } from '../types/elements'
import { isFiniteNumber } from './value'

export function applyBorderStyle(ctx: CanvasContextLike, border: PosterBorder = {}): void {
  if (isFiniteNumber(border.lineWidth) && border.lineWidth >= 0)
    ctx.lineWidth = border.lineWidth
  if (border.lineColor !== undefined)
    ctx.strokeStyle = border.lineColor
  if (Array.isArray(border.lineDash) && border.lineDash.every(isFiniteNumber))
    ctx.setLineDash(border.lineDash)
  if (isFiniteNumber(border.lineDashOffset))
    ctx.lineDashOffset = border.lineDashOffset
  if (border.lineCap)
    ctx.lineCap = border.lineCap
  if (border.lineJoin)
    ctx.lineJoin = border.lineJoin
  if (isFiniteNumber(border.miterLimit) && border.miterLimit >= 0)
    ctx.miterLimit = border.miterLimit
}

export function applyShadow(ctx: CanvasContextLike, options: {
  shadowBlur?: number
  shadowColor?: string
  shadowOffsetX?: number
  shadowOffsetY?: number
}): void {
  if (isFiniteNumber(options.shadowBlur) && options.shadowBlur >= 0)
    ctx.shadowBlur = options.shadowBlur
  if (typeof options.shadowColor === 'string')
    ctx.shadowColor = options.shadowColor
  if (isFiniteNumber(options.shadowOffsetX))
    ctx.shadowOffsetX = options.shadowOffsetX
  if (isFiniteNumber(options.shadowOffsetY))
    ctx.shadowOffsetY = options.shadowOffsetY
}

export function setPaint(ctx: CanvasContextLike, property: 'fillStyle' | 'strokeStyle', paint: CanvasPaint | undefined): void {
  if (paint !== undefined)
    ctx[property] = paint
}

export function createRoundedRectPath(ctx: CanvasContextLike, box: ElementBox, radius: number): void {
  const safeRadius = Math.max(0, Math.min(radius, box.width / 2, box.height / 2))
  const right = box.x + box.width
  const bottom = box.y + box.height
  ctx.beginPath()
  ctx.moveTo(box.x + safeRadius, box.y)
  ctx.arcTo(right, box.y, right, bottom, safeRadius)
  ctx.arcTo(right, bottom, box.x, bottom, safeRadius)
  ctx.arcTo(box.x, bottom, box.x, box.y, safeRadius)
  ctx.arcTo(box.x, box.y, right, box.y, safeRadius)
  ctx.closePath()
}

export function rotateAroundBox(ctx: CanvasContextLike, degrees: number, box: ElementBox): void {
  const centerX = box.x + box.width / 2
  const centerY = box.y + box.height / 2
  ctx.translate(centerX, centerY)
  ctx.rotate(degrees * Math.PI / 180)
  ctx.translate(-centerX, -centerY)
}
