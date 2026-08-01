import type { CanvasContextLike, ElementBox } from '../types/canvas'
import type { ElementPlan, PosterCurve } from '../types/elements'
import type { PosterInstanceOptions } from '../types/options'
import { applyBorderStyle, applyShadow, setPaint } from '../utils/context'
import { isFiniteNumber, isRecord } from '../utils/value'

type CurveConfig = Omit<PosterCurve, 'onClick'>
type Point = [number, number]
type ResolvedSegment =
  | { type: 'quadratic', control: Point, end: Point }
  | { type: 'cubic', control1: Point, control2: Point, end: Point }

interface NormalizedCurve extends Omit<CurveConfig, 'start' | 'segments'>, ElementBox {
  start: Point
  segments: ResolvedSegment[]
  lineWidth: number
}

export function resolveCurve(config: CurveConfig, parent: ElementBox, { ctx }: PosterInstanceOptions): ElementPlan {
  const curve = calculateCurve(config, parent)
  if (curve.segments.some(segment => segment.type === 'quadratic') && typeof ctx.quadraticCurveTo !== 'function')
    throw new TypeError('当前 Canvas 上下文不支持 quadraticCurveTo')
  if (curve.segments.some(segment => segment.type === 'cubic') && typeof ctx.bezierCurveTo !== 'function')
    throw new TypeError('当前 Canvas 上下文不支持 bezierCurveTo')
  return { box: curve, render: () => renderCurve(curve, ctx) }
}

function calculateCurve(config: CurveConfig, parent: ElementBox): NormalizedCurve {
  const start = resolvePoint(config.start, parent, 'start')
  if (!Array.isArray(config.segments) || config.segments.length === 0)
    throw new TypeError('segments 必须是非空数组')

  const segments = config.segments.map((segment, index): ResolvedSegment => {
    if (!isRecord(segment) || (segment.type !== 'quadratic' && segment.type !== 'cubic'))
      throw new TypeError(`segments[${index}].type 必须是 quadratic 或 cubic`)
    const end = resolvePoint(segment.end, parent, `segments[${index}].end`)
    if (segment.type === 'quadratic') {
      return {
        type: 'quadratic',
        control: resolvePoint(segment.control, parent, `segments[${index}].control`),
        end,
      }
    }
    return {
      type: 'cubic',
      control1: resolvePoint(segment.control1, parent, `segments[${index}].control1`),
      control2: resolvePoint(segment.control2, parent, `segments[${index}].control2`),
      end,
    }
  })

  let minX = start[0]
  let minY = start[1]
  let maxX = start[0]
  let maxY = start[1]
  let current = start
  for (const segment of segments) {
    const times = segment.type === 'quadratic'
      ? quadraticExtrema(current, segment.control, segment.end)
      : cubicExtrema(current, segment.control1, segment.control2, segment.end)
    for (const time of [0, 1, ...times]) {
      const point = segment.type === 'quadratic'
        ? quadraticPoint(current, segment.control, segment.end, time)
        : cubicPoint(current, segment.control1, segment.control2, segment.end, time)
      minX = Math.min(minX, point[0])
      minY = Math.min(minY, point[1])
      maxX = Math.max(maxX, point[0])
      maxY = Math.max(maxY, point[1])
    }
    current = segment.end
  }

  const lineWidth = isFiniteNumber(config.lineWidth) && config.lineWidth >= 0 ? config.lineWidth : 1
  const margin = lineWidth / 2
  return {
    ...config,
    x: minX - margin,
    y: minY - margin,
    width: maxX - minX + lineWidth,
    height: maxY - minY + lineWidth,
    start,
    segments,
    lineWidth,
  }
}

function renderCurve(curve: NormalizedCurve, ctx: CanvasContextLike): void {
  applyBorderStyle(ctx, curve)
  applyShadow(ctx, curve)
  setPaint(ctx, 'fillStyle', curve.backgroundColor)
  ctx.beginPath()
  ctx.moveTo(curve.start[0], curve.start[1])
  for (const segment of curve.segments) {
    if (segment.type === 'quadratic')
      ctx.quadraticCurveTo!(segment.control[0], segment.control[1], segment.end[0], segment.end[1])
    else
      ctx.bezierCurveTo!(segment.control1[0], segment.control1[1], segment.control2[0], segment.control2[1], segment.end[0], segment.end[1])
  }
  if (curve.closePath)
    ctx.closePath()
  if (curve.closePath && curve.backgroundColor !== undefined)
    ctx.fill()
  ctx.stroke()
}

function resolvePoint(value: unknown, parent: ElementBox, label: string): Point {
  if (!Array.isArray(value) || value.length !== 2)
    throw new TypeError(`${label} 必须是两个有限数值`)
  const point = value.map(item => typeof item === 'function'
    ? item({ parentWidth: parent.width, parentHeight: parent.height })
    : item)
  if (!isFiniteNumber(point[0]) || !isFiniteNumber(point[1]))
    throw new TypeError(`${label} 必须是两个有限数值`)
  return [point[0], point[1]]
}

function quadraticExtrema(start: Point, control: Point, end: Point): number[] {
  return [0, 1].flatMap((axis) => {
    const denominator = start[axis]! - 2 * control[axis]! + end[axis]!
    if (denominator === 0)
      return []
    const time = (start[axis]! - control[axis]!) / denominator
    return time > 0 && time < 1 ? [time] : []
  })
}

function cubicExtrema(start: Point, control1: Point, control2: Point, end: Point): number[] {
  return [0, 1].flatMap(axis => solveQuadratic(
    -start[axis]! + 3 * control1[axis]! - 3 * control2[axis]! + end[axis]!,
    2 * (start[axis]! - 2 * control1[axis]! + control2[axis]!),
    control1[axis]! - start[axis]!,
  )).filter(time => time > 0 && time < 1)
}

function solveQuadratic(a: number, b: number, c: number): number[] {
  if (a === 0)
    return b === 0 ? [] : [-c / b]
  const discriminant = b * b - 4 * a * c
  if (discriminant < 0)
    return []
  const root = Math.sqrt(discriminant)
  return [(-b + root) / (2 * a), (-b - root) / (2 * a)]
}

function quadraticPoint(start: Point, control: Point, end: Point, time: number): Point {
  const rest = 1 - time
  return [0, 1].map(axis => rest * rest * start[axis]! + 2 * rest * time * control[axis]! + time * time * end[axis]!) as Point
}

function cubicPoint(start: Point, control1: Point, control2: Point, end: Point, time: number): Point {
  const rest = 1 - time
  return [0, 1].map(axis => rest ** 3 * start[axis]! + 3 * rest * rest * time * control1[axis]! + 3 * rest * time * time * control2[axis]! + time ** 3 * end[axis]!) as Point
}
