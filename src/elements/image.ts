import type { CanvasImageLike, CanvasLike, ElementBox } from '../types/canvas'
import type { PosterImage } from '../types/elements'
import type { PosterInstanceOptions } from '../types/options'
import { applyBorderStyle, applyShadow, createRoundedRectPath } from '../utils/context'
import { resolveSelfValue } from '../utils/position'
import { isFiniteNumber } from '../utils/value'
import { loadImage } from './image-loader'

interface PreparedImage extends PosterImage {
  image?: CanvasImageLike
  imageWidth: number
  imageHeight: number
}

export type NormalizedImage = Omit<PreparedImage, keyof ElementBox> & ElementBox & {
  borderRadius: number
  sourceX: number
  sourceY: number
  sourceWidth: number
  sourceHeight: number
  drawX: number
  drawY: number
  drawWidth: number
  drawHeight: number
}

export const imagePlugin = {
  async prepare<TCanvas extends CanvasLike>(config: PosterImage, options: PosterInstanceOptions<TCanvas>): Promise<PreparedImage> {
    if (typeof config.src !== 'string' || !config.src) {
      console.error(`图片链接错误，当前为：${String(config.src)}`)
      return { ...config, imageWidth: 0, imageHeight: 0 }
    }
    try {
      const loaded = await loadImage(config.src, options)
      return { ...config, image: loaded.image, imageWidth: loaded.width, imageHeight: loaded.height }
    }
    catch {
      console.error(`${config.src} 图片加载失败`)
      return { ...config, imageWidth: 0, imageHeight: 0 }
    }
  },
  calculate(config: PreparedImage, parent: ElementBox): NormalizedImage {
    const self = { width: config.imageWidth, height: config.imageHeight }
    const left = resolveSelfValue(config.left, parent, self)
    const right = resolveSelfValue(config.right, parent, self)
    const top = resolveSelfValue(config.top, parent, self)
    const bottom = resolveSelfValue(config.bottom, parent, self)
    let width = resolveSelfValue(config.width, parent, self) ?? 0
    let height = resolveSelfValue(config.height, parent, self) ?? 0
    let x = left ?? 0
    let y = top ?? 0

    if (width <= 0 && left !== undefined && right !== undefined)
      width = Math.abs(parent.width - right - left)
    if (height <= 0 && top !== undefined && bottom !== undefined)
      height = Math.abs(parent.height - bottom - top)

    let sourceX = resolveSelfValue(config.sourceX, parent, self) ?? 0
    let sourceY = resolveSelfValue(config.sourceY, parent, self) ?? 0
    let sourceWidth = resolveSelfValue(config.sourceWidth, parent, self) ?? config.imageWidth
    let sourceHeight = resolveSelfValue(config.sourceHeight, parent, self) ?? config.imageHeight
    sourceWidth = Math.max(0, sourceWidth)
    sourceHeight = Math.max(0, sourceHeight)

    if (width <= 0 && height > 0 && sourceHeight > 0)
      width = height * sourceWidth / sourceHeight
    else if (height <= 0 && width > 0 && sourceWidth > 0)
      height = width * sourceHeight / sourceWidth
    else if (width <= 0 && height <= 0) {
      width = sourceWidth
      height = sourceHeight
    }
    if (left === undefined && right !== undefined)
      x = parent.width - right - width
    if (top === undefined && bottom !== undefined)
      y = parent.height - bottom - height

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
    const radius = resolveSelfValue(config.borderRadius, parent, { width, height })
    return {
      ...config,
      x,
      y,
      width,
      height,
      sourceX,
      sourceY,
      sourceWidth,
      sourceHeight,
      drawX,
      drawY,
      drawWidth,
      drawHeight,
      borderRadius: radius !== undefined && radius >= 0 ? radius : 0,
    }
  },
  render(image: NormalizedImage, { ctx }: PosterInstanceOptions): void {
    if (!image.image || image.width <= 0 || image.height <= 0 || image.sourceWidth <= 0 || image.sourceHeight <= 0)
      return
    const borderWidth = isFiniteNumber(image.border?.lineWidth) ? image.border.lineWidth : 0
    applyShadow(ctx, image)
    ctx.save()
    if (image.borderRadius > 0 || borderWidth > 0) {
      createRoundedRectPath(ctx, image, image.borderRadius)
      ctx.clip()
    }
    if (image.flipX || image.flipY) {
      ctx.translate(image.flipX ? image.x * 2 + image.width : 0, image.flipY ? image.y * 2 + image.height : 0)
      ctx.scale(image.flipX ? -1 : 1, image.flipY ? -1 : 1)
    }
    ctx.drawImage(
      image.image,
      image.sourceX,
      image.sourceY,
      image.sourceWidth,
      image.sourceHeight,
      image.drawX,
      image.drawY,
      image.drawWidth,
      image.drawHeight,
    )
    ctx.restore()
    if (image.border && borderWidth > 0) {
      createRoundedRectPath(ctx, image, image.borderRadius)
      applyBorderStyle(ctx, image.border)
      ctx.stroke()
    }
  },
}
