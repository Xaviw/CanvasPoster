import type { CanvasContextLike, CanvasLike, ElementBox, TextMetricsLike } from '../../types/canvas'
import type { ElementPlan, PosterText, PosterTextCommonOptions } from '../../types/elements'
import type { PosterInstanceOptions } from '../../types/options'
import type { LayoutConstraints, Measurement } from '../../layout/index'
import { layoutElement } from '../../layout/index'
import { isFiniteNumber } from '../../utils/value'
import { layoutText } from './layout'
import type { TextLayout } from './layout'
import { renderTextLayout } from './render'
import { applyTextStyle, normalizeTextStyle } from './style'

type PreparedText = Omit<PosterText, 'onClick'>

const adapterFontCaches = new WeakMap<object, Map<string, Promise<unknown>>>()
const FONT_CACHE_LIMIT = 20

export async function resolveText<TCanvas extends CanvasLike>(config: PreparedText, parent: ElementBox, options: PosterInstanceOptions<TCanvas>): Promise<ElementPlan> {
  const prepared = await prepareText(config, options)
  const intrinsic = layoutText(prepared, options.ctx, Number.POSITIVE_INFINITY)
  const layout = layoutElement(prepared, parent, intrinsic, constraints => measurePreparedText(prepared, constraints, options.ctx))
  return {
    box: layout.box,
    render: () => renderPreparedText(prepared, layout.box, layout.data, options.ctx),
  }
}

export async function prepareText<TCanvas extends CanvasLike>(config: PreparedText, options: PosterInstanceOptions<TCanvas>): Promise<PreparedText> {
  const runs = Array.isArray(config.content) ? [config, ...config.content] : [config]
  const fonts = runs
    .map(run => [run.fontFamily, run.fontFamilySrc] as const)
    .filter((font): font is readonly [string, string] => Boolean(font[0] && font[1]))
  const pending = fonts.map(([family, source]) => loadFont(family, source, options))
  if (options.drawingAdapter.strictResourceLoading)
    await Promise.all(pending)
  else
    await Promise.allSettled(pending)
  return config
}

function measurePreparedText(config: PreparedText, constraints: LayoutConstraints, ctx: CanvasContextLike): Measurement<TextLayout> {
  const maximumWidth = constraints.width ?? constraints.availableWidth
  const layout = layoutText(config, ctx, maximumWidth)
  return { width: layout.width, height: layout.height, data: layout }
}

function renderPreparedText(config: PreparedText, box: ElementBox, layout: TextLayout, ctx: CanvasContextLike): void {
  if (box.width <= 0 || box.height <= 0)
    return
  renderTextLayout(config, layout, { ctx, x: box.x, y: box.y, width: box.width })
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

function loadFont<TCanvas extends CanvasLike>(family: string, source: string, options: PosterInstanceOptions<TCanvas>): Promise<unknown> {
  const adapter = options.drawingAdapter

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
