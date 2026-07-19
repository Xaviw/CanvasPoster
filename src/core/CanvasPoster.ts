import type { CanvasLike, ElementBox, PosterPointerEvent, TextMetricsLike } from '../types/canvas'
import type { PosterElement, PosterElements, PosterText, PosterTextCommonOptions } from '../types/elements'
import type { PosterInstanceOptions, PosterOptions } from '../types/options'
import { imagePlugin } from '../elements/image'
import { linePlugin } from '../elements/line'
import { rectPlugin } from '../elements/rect'
import { measureEnhancedText, measureText, textPlugin } from '../elements/text/index'
import { getCanvasDisplaySize } from '../platform/browser'
import { resolvePlatformAdapter } from '../platform/resolve'
import { rotateAroundBox } from '../utils/context'
import { isFiniteNumber, isRecord, positiveNumber } from '../utils/value'

interface ResolvedElement<TCanvas extends CanvasLike, TEvent extends PosterPointerEvent> {
  config: PosterElement<TEvent, TCanvas>
  box: ElementBox & Record<string, any>
  absoluteX: number
  absoluteY: number
}

interface DrawState<TCanvas extends CanvasLike, TEvent extends PosterPointerEvent> {
  configs: PosterElements<TCanvas, TEvent>
  cache: Array<ResolvedElement<TCanvas, TEvent> | undefined>
  resolutionCache: Map<number, Promise<ResolvedElement<TCanvas, TEvent>>>
}

const elementPlugins = {
  image: imagePlugin,
  line: linePlugin,
  rect: rectPlugin,
  text: textPlugin,
}

export class CanvasPoster<
  TCanvas extends CanvasLike = CanvasLike,
  TEvent extends PosterPointerEvent = PosterPointerEvent,
> {
  private readonly initialized: Promise<void>
  private readonly boundClickHandler = (event: TEvent) => this.clickHandler(event)
  private options!: PosterInstanceOptions<TCanvas>
  private cache: Array<ResolvedElement<TCanvas, TEvent> | undefined> = []
  private drawQueue: Promise<void> = Promise.resolve()
  private destroyed = false

  /**
   * 未传 width、height 时会读取 Canvas 显示尺寸，最后才回退到节点自身尺寸。
   * 小程序组件内使用选择器时，第二个参数仍用于限定查询作用域。
   */
  constructor(options: PosterOptions<TCanvas>, componentThis?: unknown) {
    this.initialized = this.initialize(options, componentThis)
  }

  draw(configs: PosterElements<TCanvas, TEvent>): Promise<void> {
    if (!Array.isArray(configs)) {
      console.error(`draw 参数错误，当前为：${String(configs)}`)
      return Promise.resolve()
    }

    const task = this.drawQueue.then(() => this.performDraw(configs))
    // 单次失败不应阻断后续绘制进入队列，但本次调用仍向调用方传播异常。
    this.drawQueue = task.catch(() => undefined)
    return task
  }

  private async performDraw(configs: PosterElements<TCanvas, TEvent>): Promise<void> {
    await this.initialized
    if (this.destroyed)
      throw new Error('CanvasPoster 已销毁')

    this.detachClickListener()
    const previousCache = this.cache
    const state: DrawState<TCanvas, TEvent> = {
      configs,
      cache: Array.from({ length: configs.length }),
      resolutionCache: new Map(),
    }

    try {
      for (let index = 0; index < configs.length; index++) {
        const config = configs[index]
        if (typeof config === 'function') {
          this.options.ctx.save()
          try {
            await config({ ...this.options })
          }
          finally {
            this.options.ctx.restore()
          }
          continue
        }
        if (!isPosterElement(config)) {
          console.error(`不支持的绘制项，索引：${index}`)
          continue
        }
        const resolved = await this.resolveElement(index, new Set(), state)
        this.renderElement(resolved)
      }

      if (!this.destroyed)
        this.cache = state.cache
    }
    catch (error) {
      if (!this.destroyed)
        this.cache = previousCache
      throw error
    }
    finally {
      if (!this.destroyed)
        this.attachClickListener()
    }
  }

  clickHandler(event: TEvent): void {
    if (this.destroyed)
      return
    const { width, height, nodeWidth, nodeHeight } = this.options
    const x = event.offsetX * width / nodeWidth
    const y = event.offsetY * height / nodeHeight
    for (let index = this.cache.length - 1; index >= 0; index--) {
      const item = this.cache[index]
      if (!item?.config.onClick)
        continue
      if (containsPoint(item, x, y)) {
        item.config.onClick.call(item.config, event, { ...this.options })
        return
      }
    }
  }

  async measure(content: PosterTextCommonOptions): Promise<TextMetricsLike> {
    await this.initialized
    return measureText(content, this.options.ctx)
  }

  async measureHeight(content: PosterText<TEvent>, maxWidth?: number): Promise<{ fullWidth: number, height: number, width: number }> {
    await this.initialized
    const prepared = await textPlugin.prepare(content as unknown as PosterText, this.options as unknown as PosterInstanceOptions)
    const layout = measureEnhancedText(prepared, this.options.ctx, positiveNumber(maxWidth) ?? this.options.width)
    return { fullWidth: layout.fullWidth, height: layout.height, width: layout.width }
  }

  /** 移除浏览器事件监听。Canvas 节点不再使用时应主动调用。 */
  destroy(): void {
    this.destroyed = true
    this.detachClickListener()
    this.cache = []
  }

  private async initialize(rawOptions: PosterOptions<TCanvas>, componentThis?: unknown): Promise<void> {
    if (!isRecord(rawOptions))
      throw new TypeError(`CanvasPoster 参数错误，当前为：${String(rawOptions)}`)
    const adapter = resolvePlatformAdapter(rawOptions.adapter)
    let node = rawOptions.node
    let selectedSize: { width: number, height: number } | undefined
    if (typeof node === 'string') {
      if (!adapter.selectCanvas)
        throw new Error('当前环境不支持 Canvas 选择器，请传入 Canvas 节点或配置 adapter.selectCanvas')
      const selected = await adapter.selectCanvas(node, componentThis)
      node = selected.node
      selectedSize = selected
    }
    if (!node || typeof node.getContext !== 'function')
      throw new TypeError(`CanvasPoster 参数错误，当前为：${String(rawOptions.node)}`)

    const displaySize = selectedSize ?? getCanvasDisplaySize(node)
    const width = positiveNumber(rawOptions.width) ?? positiveNumber(displaySize.width)
    const height = positiveNumber(rawOptions.height) ?? positiveNumber(displaySize.height)
    if (!width || !height)
      throw new TypeError('CanvasPoster 需要有效的 width 和 height')
    const nodeWidth = positiveNumber(rawOptions.nodeWidth) ?? positiveNumber(displaySize.width) ?? width
    const nodeHeight = positiveNumber(rawOptions.nodeHeight) ?? positiveNumber(displaySize.height) ?? height
    const context = node.getContext('2d')
    if (!context)
      throw new Error('获取 Canvas 上下文失败')
    const dpr = positiveNumber(rawOptions.dpr) ?? positiveNumber(adapter.getPixelRatio?.()) ?? 1
    node.width = Math.round(width * dpr)
    node.height = Math.round(height * dpr)
    context.scale(dpr, dpr)
    this.options = {
      node,
      ctx: context,
      width,
      height,
      nodeWidth,
      nodeHeight,
      dpr,
      debug: rawOptions.debug ?? false,
      adapter,
    }
  }

  private resolveElement(
    index: number,
    ancestors: Set<number>,
    state: DrawState<TCanvas, TEvent>,
  ): Promise<ResolvedElement<TCanvas, TEvent>> {
    const cached = state.resolutionCache.get(index)
    if (cached)
      return cached
    if (ancestors.has(index))
      return Promise.reject(new Error(`relativeTo 存在循环依赖，索引：${[...ancestors, index].join(' -> ')}`))

    const pending = this.calculateElement(index, new Set([...ancestors, index]), state)
    state.resolutionCache.set(index, pending)
    return pending
  }

  private async calculateElement(
    index: number,
    ancestors: Set<number>,
    state: DrawState<TCanvas, TEvent>,
  ): Promise<ResolvedElement<TCanvas, TEvent>> {
    const item = state.configs[index]
    if (!isPosterElement<TCanvas, TEvent>(item))
      throw new TypeError(`索引 ${index} 不是配置式绘制项`)
    const config = item as PosterElement<TEvent, TCanvas>
    const parentIndex = config.relativeTo
      ? state.configs.findIndex(item => isPosterElement(item) && item.id === config.relativeTo)
      : -1
    let parent: ElementBox = { x: 0, y: 0, width: this.options.width, height: this.options.height }
    let parentX = 0
    let parentY = 0
    if (parentIndex >= 0) {
      const resolvedParent = await this.resolveElement(parentIndex, ancestors, state)
      parent = resolvedParent.box
      parentX = resolvedParent.absoluteX
      parentY = resolvedParent.absoluteY
    }

    const plugin = elementPlugins[config.type] as any
    const prepared = await plugin.prepare(config, this.options)
    const box = await plugin.calculate(prepared, parent, { ...this.options, maxWidth: parent.width })
    const resolved: ResolvedElement<TCanvas, TEvent> = { config, box, absoluteX: parentX + box.x, absoluteY: parentY + box.y }
    state.cache[index] = resolved
    return resolved
  }

  private renderElement(resolved: ResolvedElement<TCanvas, TEvent>): void {
    const { ctx } = this.options
    const { config, box, absoluteX, absoluteY } = resolved
    const plugin = elementPlugins[config.type] as any
    ctx.save()
    try {
      ctx.translate(absoluteX - box.x, absoluteY - box.y)
      const rotation = isFiniteNumber(config.rotate) ? config.rotate : 0
      if (rotation)
        rotateAroundBox(ctx, rotation, box)
      if (isFiniteNumber(config.globalAlpha) && config.globalAlpha >= 0 && config.globalAlpha <= 1)
        ctx.globalAlpha = config.globalAlpha
      plugin.render(box, this.options)
      this.renderDebugBox(box)
    }
    finally {
      ctx.restore()
    }
  }

  private renderDebugBox(box: ElementBox): void {
    const debug = this.options.debug
    if (!debug)
      return
    const { ctx } = this.options
    ctx.save()
    ctx.strokeStyle = typeof debug === 'object' && debug.lineColor ? debug.lineColor : '#ff0000'
    ctx.lineWidth = typeof debug === 'object' && isFiniteNumber(debug.lineWidth) ? debug.lineWidth : 2
    ctx.strokeRect(box.x, box.y, box.width, box.height)
    ctx.restore()
  }

  private attachClickListener(): void {
    this.options.node.addEventListener?.('click', this.boundClickHandler)
  }

  private detachClickListener(): void {
    this.options?.node.removeEventListener?.('click', this.boundClickHandler)
  }
}

function isPosterElement<
  TCanvas extends CanvasLike = CanvasLike,
  TEvent extends PosterPointerEvent = PosterPointerEvent,
>(value: unknown): value is PosterElement<TEvent, TCanvas> {
  return isRecord(value) && typeof value.type === 'string' && value.type in elementPlugins
}

function containsPoint<TCanvas extends CanvasLike, TEvent extends PosterPointerEvent>(
  item: ResolvedElement<TCanvas, TEvent>,
  x: number,
  y: number,
): boolean {
  const { box, absoluteX, absoluteY, config } = item
  let testX = x
  let testY = y
  if (isFiniteNumber(config.rotate) && config.rotate !== 0) {
    // 点击坐标反向旋转后再命中轴对齐盒，旋转元素的点击范围因此与视觉一致。
    const centerX = absoluteX + box.width / 2
    const centerY = absoluteY + box.height / 2
    const radians = -config.rotate * Math.PI / 180
    const offsetX = x - centerX
    const offsetY = y - centerY
    testX = centerX + offsetX * Math.cos(radians) - offsetY * Math.sin(radians)
    testY = centerY + offsetX * Math.sin(radians) + offsetY * Math.cos(radians)
  }
  return testX >= absoluteX
    && testX <= absoluteX + box.width
    && testY >= absoluteY
    && testY <= absoluteY + box.height
}
