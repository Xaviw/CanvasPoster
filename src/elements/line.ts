import type { ElementBox } from '../types/canvas'
import type { PosterLine } from '../types/elements'
import { applyBorderStyle, applyShadow, setPaint } from '../utils/context'
import { resolveContainerValue } from '../utils/position'
import { isFiniteNumber } from '../utils/value'

export interface NormalizedLine extends PosterLine, ElementBox {
  points: [number, number][]
  lineWidth: number
}

export const linePlugin = {
  prepare(config: PosterLine): PosterLine {
    return config
  },
  calculate(config: PosterLine, parent: ElementBox): NormalizedLine {
    const lineWidth = isFiniteNumber(config.lineWidth) && config.lineWidth >= 0 ? config.lineWidth : 1
    const points: [number, number][] = []
    let minX = Number.POSITIVE_INFINITY
    let minY = Number.POSITIVE_INFINITY
    let maxX = Number.NEGATIVE_INFINITY
    let maxY = Number.NEGATIVE_INFINITY

    if (Array.isArray(config.points)) {
      for (const point of config.points) {
        if (!Array.isArray(point) || point.length !== 2)
          continue
        const x = resolveContainerValue(point[0], parent)
        const y = resolveContainerValue(point[1], parent)
        if (x === undefined || y === undefined)
          continue
        points.push([x, y])
        minX = Math.min(minX, x)
        minY = Math.min(minY, y)
        maxX = Math.max(maxX, x)
        maxY = Math.max(maxY, y)
      }
    }

    const box = points.length
      ? { x: minX - lineWidth / 2, y: minY - lineWidth / 2, width: maxX - minX + lineWidth, height: maxY - minY + lineWidth }
      : { x: 0, y: 0, width: 0, height: 0 }
    return { ...config, ...box, points, lineWidth }
  },
  render(line: NormalizedLine, { ctx }: { ctx: import('../types/canvas').CanvasContextLike }): void {
    if (line.points.length < 2) {
      console.error(`line points 参数错误，当前 points 计算后为：${JSON.stringify(line.points)}`)
      return
    }
    applyBorderStyle(ctx, {
      lineWidth: line.lineWidth,
      lineColor: line.lineColor,
      lineDash: line.lineDash,
      lineDashOffset: line.lineDashOffset,
      lineCap: line.lineCap,
      lineJoin: line.lineJoin,
      miterLimit: line.miterLimit,
    })
    applyShadow(ctx, line)
    setPaint(ctx, 'fillStyle', line.backgroundColor)
    const [first, ...rest] = line.points
    if (!first)
      return
    ctx.beginPath()
    ctx.moveTo(first[0], first[1])
    for (const point of rest)
      ctx.lineTo(point[0], point[1])
    if (line.closePath)
      ctx.closePath()
    if (line.closePath && line.backgroundColor !== undefined)
      ctx.fill()
    ctx.stroke()
  },
}
