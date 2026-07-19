import type { CanvasContextLike, ElementBox, TextMetricsLike } from '../../types/canvas'
import type { PosterText, PosterTextCommonOptions } from '../../types/elements'
import type { PosterInstanceOptions } from '../../types/options'
import { calculateBox, resolveContainerValue } from '../../utils/position'
import { isFiniteNumber } from '../../utils/value'
import { layoutText } from './layout'
import type { TextLayout } from './layout'
import { renderTextLayout } from './render'
import { applyTextStyle, normalizeTextStyle } from './style'

interface PreparedText extends PosterText {
  layout?: TextLayout
}

export type NormalizedText = Omit<PreparedText, keyof ElementBox> & ElementBox & {
  drawX: number
  layoutWidth: number
  layout: TextLayout
}

const adapterFontCaches = new WeakMap<object, Map<string, Promise<unknown>>>()
const FONT_CACHE_LIMIT = 20

export const textPlugin = {
  async prepare(config: PosterText, options: PosterInstanceOptions): Promise<PreparedText> {
    const runs = Array.isArray(config.content) ? [config, ...config.content] : [config]
    const fonts = runs
      .map(run => [run.fontFamily, run.fontFamilySrc] as const)
      .filter((font): font is readonly [string, string] => Boolean(font[0] && font[1]))
    await Promise.allSettled(fonts.map(([family, source]) => loadFont(family, source, options)))
    return config
  },
  calculate(config: PreparedText, parent: ElementBox, options: PosterInstanceOptions & { maxWidth: number }): NormalizedText {
    const requested = calculateBox(config, parent)
    const layoutWidth = requested.width > 0 ? requested.width : options.maxWidth
    const layout = layoutText(config, options.ctx, layoutWidth)
    const width = layout.width
    const height = layout.height
    const right = resolveContainerValue(config.right, parent)
    const bottom = resolveContainerValue(config.bottom, parent)
    let drawX = requested.x
    let x = requested.x
    if (requested.width <= 0 && right !== undefined)
      drawX = parent.width - right - layoutWidth
    if (config.textAlign === 'center')
      x = drawX + (layoutWidth - width) / 2
    else if (config.textAlign === 'right')
      x = drawX + layoutWidth - width
    let y = requested.y
    if (requested.height <= 0 && bottom !== undefined)
      y = parent.height - bottom - height
    return { ...config, x, y, width, height, drawX, layoutWidth, layout }
  },
  render(text: NormalizedText, { ctx }: PosterInstanceOptions): void {
    renderTextLayout(text, text.layout, { ctx, x: text.drawX, y: text.y, width: text.layoutWidth })
  },
}

export function measureText(content: PosterTextCommonOptions, ctx: CanvasContextLike): TextMetricsLike {
  ctx.save()
  applyTextStyle(ctx, normalizeTextStyle(content))
  const result = ctx.measureText(content.content)
  ctx.restore()
  return result
}

export function measureEnhancedText(text: PosterText, ctx: CanvasContextLike, maximumWidth: number): TextLayout {
  return layoutText(text, ctx, isFiniteNumber(maximumWidth) && maximumWidth > 0 ? maximumWidth : Number.POSITIVE_INFINITY)
}

function loadFont(family: string, source: string, options: PosterInstanceOptions): Promise<unknown> {
  const adapter = options.adapter
  if (!adapter?.loadFont)
    return Promise.resolve()

  let loadedFonts = adapterFontCaches.get(adapter)
  if (!loadedFonts) {
    loadedFonts = new Map()
    adapterFontCaches.set(adapter, loadedFonts)
  }
  const key = `${family}\0${source}`
  const cached = loadedFonts.get(key)
  if (cached) {
    loadedFonts.delete(key)
    loadedFonts.set(key, cached)
    return cached
  }
  const pending = Promise.resolve(adapter.loadFont(family, source)).catch((error) => {
    if (loadedFonts.get(key) === pending)
      loadedFonts.delete(key)
    throw error
  })
  if (loadedFonts.size >= FONT_CACHE_LIMIT) {
    const oldest = loadedFonts.keys().next().value
    if (oldest !== undefined)
      loadedFonts.delete(oldest)
  }
  loadedFonts.set(key, pending)
  return pending
}
