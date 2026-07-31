import type { CanvasContextLike, CanvasImageLike, CanvasLike, ElementBox } from '../types/canvas'
import type { ElementPlan, PositionContext, PosterImage } from '../types/elements'
import type { PosterInstanceOptions } from '../types/options'
import type { LayoutConstraints, Measurement } from '../layout/index'
import { layoutElement, resolveBoxValue, resolvePositionValue } from '../layout/index'
import { applyBorderStyle, applyShadow, createRoundedRectPath } from '../utils/context'
import { isFiniteNumber } from '../utils/value'
import { loadImage } from './image-loader'

type ImageConfig = Omit<PosterImage, 'onClick'>

interface PreparedImage extends ImageConfig {
  image?: CanvasImageLike
  imageWidth: number
  imageHeight: number
}

interface MeasuredImage {
  sourceX: number
  sourceY: number
  sourceWidth: number
  sourceHeight: number
}

export async function resolveImage<TCanvas extends CanvasLike>(config: ImageConfig, parent: ElementBox, options: PosterInstanceOptions<TCanvas>): Promise<ElementPlan> {
  const prepared = await prepareImage(config, options)
  const intrinsic = { width: prepared.imageWidth, height: prepared.imageHeight }
  const layout = layoutElement(prepared, parent, intrinsic, (constraints, context) => measureImage(prepared, constraints, context))
  return {
    box: layout.box,
    render: () => renderImage(prepared, layout.box, layout.data, parent, options.ctx),
  }
}

async function prepareImage<TCanvas extends CanvasLike>(config: ImageConfig, options: PosterInstanceOptions<TCanvas>): Promise<PreparedImage> {
  if (typeof config.src !== 'string' || !config.src) {
    if (options.drawingAdapter.strictResourceLoading)
      throw new TypeError('图片 src 必须是非空字符串')
    console.error(`图片链接错误，当前为：${String(config.src)}`)
    return { ...config, imageWidth: 0, imageHeight: 0 }
  }
  try {
    const loaded = await loadImage(config.src, options)
    return { ...config, image: loaded.image, imageWidth: loaded.width, imageHeight: loaded.height }
  }
  catch (error) {
    if (options.drawingAdapter.strictResourceLoading)
      throw error
    console.error(`${config.src} 图片加载失败`)
    return { ...config, imageWidth: 0, imageHeight: 0 }
  }
}

function measureImage(config: PreparedImage, constraints: LayoutConstraints, context: PositionContext): Measurement<MeasuredImage> {
  const sourceX = resolvePositionValue(config.sourceX, context, 'sourceX') ?? 0
  const sourceY = resolvePositionValue(config.sourceY, context, 'sourceY') ?? 0
  const sourceWidth = resolvePositionValue(config.sourceWidth, context, 'sourceWidth', true) ?? config.imageWidth
  const sourceHeight = resolvePositionValue(config.sourceHeight, context, 'sourceHeight', true) ?? config.imageHeight
  let width = constraints.width
  let height = constraints.height
  if (width === undefined && height !== undefined)
    width = sourceHeight > 0 ? height * sourceWidth / sourceHeight : 0
  else if (height === undefined && width !== undefined)
    height = sourceWidth > 0 ? width * sourceHeight / sourceWidth : 0
  else if (width === undefined && height === undefined) {
    width = sourceWidth
    height = sourceHeight
  }
  return { width: width ?? 0, height: height ?? 0, data: { sourceX, sourceY, sourceWidth, sourceHeight } }
}

function renderImage(config: PreparedImage, box: ElementBox, measured: MeasuredImage, parent: ElementBox, ctx: CanvasContextLike): void {
  const { x, y, width, height } = box
  let { sourceX, sourceY, sourceWidth, sourceHeight } = measured

  let drawX = x
  let drawY = y
  let drawWidth = width
  let drawHeight = height
  if (width > 0 && height > 0 && sourceWidth > 0 && sourceHeight > 0) {
    const sourceRatio = sourceWidth / sourceHeight
    const targetRatio = width / height
    if (config.mode === 'aspectFill') {
      if (sourceRatio > targetRatio) {
        const croppedWidth = sourceHeight * targetRatio
        sourceX += (sourceWidth - croppedWidth) / 2
        sourceWidth = croppedWidth
      }
      else {
        const croppedHeight = sourceWidth / targetRatio
        sourceY += (sourceHeight - croppedHeight) / 2
        sourceHeight = croppedHeight
      }
    }
    else if (config.mode === 'aspectFit') {
      if (sourceRatio > targetRatio) {
        drawHeight = width / sourceRatio
        drawY += (height - drawHeight) / 2
      }
      else {
        drawWidth = height * sourceRatio
        drawX += (width - drawWidth) / 2
      }
    }
  }
  const radius = resolveBoxValue(config.borderRadius, parent, box, 'borderRadius')
  const borderRadius = radius !== undefined && radius >= 0 ? radius : 0
  if (!config.image || width <= 0 || height <= 0 || sourceWidth <= 0 || sourceHeight <= 0)
    return
  const borderWidth = isFiniteNumber(config.border?.lineWidth) ? config.border.lineWidth : 0
  applyShadow(ctx, config)
  ctx.save()
  if (borderRadius > 0 || borderWidth > 0) {
    createRoundedRectPath(ctx, box, borderRadius)
    ctx.clip()
  }
  if (config.flipX || config.flipY) {
    ctx.translate(config.flipX ? x * 2 + width : 0, config.flipY ? y * 2 + height : 0)
    ctx.scale(config.flipX ? -1 : 1, config.flipY ? -1 : 1)
  }
  ctx.drawImage(
    config.image,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    drawX,
    drawY,
    drawWidth,
    drawHeight,
  )
  ctx.restore()
  if (config.border && borderWidth > 0) {
    createRoundedRectPath(ctx, box, borderRadius)
    applyBorderStyle(ctx, config.border)
    ctx.stroke()
  }
}
