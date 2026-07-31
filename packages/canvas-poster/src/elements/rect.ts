import type { ElementBox } from '../types/canvas'
import type { PosterRect } from '../types/elements'
import type { ElementPlan } from '../types/elements'
import type { PosterInstanceOptions } from '../types/options'
import type { LayoutConstraints, Measurement } from '../layout/index'
import { layoutElement, resolveBoxValue } from '../layout/index'
import { applyBorderStyle, applyShadow, createRoundedRectPath, setPaint } from '../utils/context'
import { isFiniteNumber } from '../utils/value'

type RectConfig = Omit<PosterRect, 'onClick'>

export function resolveRect(config: RectConfig, parent: ElementBox, { ctx }: PosterInstanceOptions): ElementPlan {
  const layout = layoutElement(config, parent, { width: 0, height: 0 }, measureRect)
  return {
    box: layout.box,
    render: () => renderRect(config, layout.box, parent, ctx),
  }
}

function measureRect(constraints: LayoutConstraints): Measurement<undefined> {
  return {
    width: constraints.availableWidth,
    height: constraints.availableHeight,
    data: undefined,
  }
}

function renderRect(config: RectConfig, box: ElementBox, parent: ElementBox, ctx: import('../types/canvas').CanvasContextLike): void {
  const radius = resolveBoxValue(config.borderRadius, parent, box, 'borderRadius')
  const borderRadius = radius !== undefined && radius >= 0 ? radius : 0
  const { x, y, width, height } = box
  const { backgroundColor, border } = config
  if (width <= 0 || height <= 0)
    return

  createRoundedRectPath(ctx, { x, y, width, height }, borderRadius)
  applyShadow(ctx, config)
  if (backgroundColor !== undefined) {
    setPaint(ctx, 'fillStyle', backgroundColor)
    ctx.fill()
  }
  if (border && isFiniteNumber(border.lineWidth) && border.lineWidth > 0) {
    applyBorderStyle(ctx, border)
    ctx.stroke()
  }
}
