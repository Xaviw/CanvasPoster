import type { ElementBox } from '../types/canvas'
import type { PosterRect } from '../types/elements'
import { applyBorderStyle, applyShadow, createRoundedRectPath, setPaint } from '../utils/context'
import { calculateBox, resolveSelfValue } from '../utils/position'
import { isFiniteNumber } from '../utils/value'

export type NormalizedRect = Omit<PosterRect, keyof ElementBox> & ElementBox & {
  borderRadius: number
}

export const rectPlugin = {
  prepare(config: PosterRect): PosterRect {
    return config
  },
  calculate(config: PosterRect, parent: ElementBox): NormalizedRect {
    const box = calculateBox(config, parent, true)
    const radius = resolveSelfValue(config.borderRadius, parent, { width: box.width, height: box.height })
    return { ...config, ...box, borderRadius: radius !== undefined && radius >= 0 ? radius : 0 }
  },
  render(rect: NormalizedRect, { ctx }: { ctx: import('../types/canvas').CanvasContextLike }): void {
    const { x, y, width, height, borderRadius, backgroundColor, border } = rect
    if (width <= 0 || height <= 0)
      return

    createRoundedRectPath(ctx, { x, y, width, height }, borderRadius)
    applyShadow(ctx, rect)
    if (backgroundColor !== undefined) {
      setPaint(ctx, 'fillStyle', backgroundColor)
      ctx.fill()
    }
    if (border && isFiniteNumber(border.lineWidth) && border.lineWidth > 0) {
      applyBorderStyle(ctx, border)
      ctx.stroke()
    }
  },
}
