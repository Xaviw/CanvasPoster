import type { CanvasContextLike, ElementBox } from '../types/canvas'
import type { ElementPlan, PosterEllipse } from '../types/elements'
import type { PosterInstanceOptions } from '../types/options'
import type { LayoutConstraints, Measurement } from '../layout/index'
import { layoutElement } from '../layout/index'
import { applyBorderStyle, applyShadow, createRoundedRectPath, setPaint } from '../utils/context'
import { isFiniteNumber } from '../utils/value'

type EllipseConfig = Omit<PosterEllipse, 'onClick'>

export function resolveEllipse(config: EllipseConfig, parent: ElementBox, { ctx }: PosterInstanceOptions): ElementPlan {
  const layout = layoutElement(config, parent, { width: 0, height: 0 }, measureEllipse)
  return {
    box: layout.box,
    render: () => renderEllipse(config, layout.box, ctx),
  }
}

function measureEllipse(constraints: LayoutConstraints): Measurement<undefined> {
  return {
    width: constraints.availableWidth,
    height: constraints.availableHeight,
    data: undefined,
  }
}

function renderEllipse(config: EllipseConfig, box: ElementBox, ctx: CanvasContextLike): void {
  const { x, y, width, height } = box
  if (width <= 0 || height <= 0)
    return

  ctx.save()
  try {
    ctx.translate(x + width / 2, y + height / 2)
    ctx.scale(width / 2, height / 2)
    createRoundedRectPath(ctx, { x: -1, y: -1, width: 2, height: 2 }, 1)
  }
  finally {
    ctx.restore()
  }

  applyShadow(ctx, config)
  if (config.backgroundColor !== undefined) {
    setPaint(ctx, 'fillStyle', config.backgroundColor)
    ctx.fill()
  }
  if (config.border && isFiniteNumber(config.border.lineWidth) && config.border.lineWidth > 0) {
    applyBorderStyle(ctx, config.border)
    ctx.stroke()
  }
}
