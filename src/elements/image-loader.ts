import type { CanvasImageLike, CanvasLike } from '../types/canvas'
import type { PosterInstanceOptions } from '../types/options'

const canvasImageCache = new WeakMap<object, Map<string, Promise<LoadedImage>>>()
const IMAGE_CACHE_LIMIT = 20

export interface LoadedImage {
  image: CanvasImageLike
  width: number
  height: number
}

export function loadImage<TCanvas extends CanvasLike>(src: string, options: PosterInstanceOptions<TCanvas>): Promise<LoadedImage> {
  const cacheOwner = options.node as object
  let cache = canvasImageCache.get(cacheOwner)
  if (!cache) {
    cache = new Map()
    canvasImageCache.set(cacheOwner, cache)
  }
  const cached = cache.get(src)
  if (cached) {
    cache.delete(src)
    cache.set(src, cached)
    return cached
  }

  const pending = new Promise<LoadedImage>((resolve, reject) => {
    let image: CanvasImageLike
    try {
      image = options.adapter?.createImage?.(options.node)
        ?? options.node.createImage?.()
        ?? createBrowserImage()
    }
    catch (error) {
      reject(error)
      return
    }
    image.onload = () => resolve({ image, width: image.width, height: image.height })
    image.onerror = error => reject(error ?? new Error(`${src} 图片加载失败`))
    image.src = src
  }).catch((error) => {
    if (cache?.get(src) === pending)
      cache.delete(src)
    throw error
  })
  if (cache.size >= IMAGE_CACHE_LIMIT) {
    const oldest = cache.keys().next().value
    if (oldest !== undefined)
      cache.delete(oldest)
  }
  cache.set(src, pending)
  return pending
}

function createBrowserImage(): CanvasImageLike {
  if (!globalThis.Image)
    throw new Error('当前环境无法创建图片，请配置 CanvasPlatformAdapter.createImage')
  return new Image()
}
