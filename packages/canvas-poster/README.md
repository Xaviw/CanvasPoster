# CanvasPoster

基于 TypeScript、Rollup 和 Vitest 的跨端 Canvas 海报绘制库。支持 PC / 移动浏览器，以及微信、QQ、抖音、百度、支付宝、快手、京东、小红书等小程序宿主；非标准宿主可分别注入绘制与导出适配器。

## 安装

```bash
pnpm add @xaviw/canvas-poster
```

按运行平台选择入口，可获得更准确且互不污染的类型提示：

```ts
import { CanvasPoster } from '@xaviw/canvas-poster/web'
// import { CanvasPoster } from '@xaviw/canvas-poster/miniprogram'
```

通用入口 `@xaviw/canvas-poster` 使用不依赖 DOM 或厂商命名空间的结构类型，适合跨端源码共享；它不探测全局环境，要求显式传入 `drawingAdapter` 或 `exportAdapter`。

## 浏览器

```ts
import { CanvasPoster, saveCanvasAsImage } from '@xaviw/canvas-poster/web'

const canvas = document.querySelector('canvas')!
const poster = new CanvasPoster({ node: canvas, width: 750, height: 1000 })

await poster.draw([
  { type: 'rect', id: 'card', left: 40, top: 40, width: 670, height: 920, borderRadius: 16, backgroundColor: '#fff' },
  { type: 'image', relativeTo: 'card', src: '/cover.jpg', left: 24, top: 24, width: 622, height: 400, mode: 'aspectFill' },
  { type: 'text', relativeTo: 'card', content: '跨端 Canvas 海报', left: 24, top: 448, width: 622, fontSize: 36, lineClamp: 2 },
])

await saveCanvasAsImage(canvas, { fileName: 'poster.png' })
```

未传 `width` / `height` 时，浏览器按 CSS 尺寸、布局尺寸、节点尺寸依次推断；`dpr` 默认读取 `devicePixelRatio`。

## 小程序

常见宿主会从 `wx`、`qq`、`tt`、`swan`、`my`、`ks`、`jd`、`xhs` 自动识别：

```ts
import { CanvasPoster, saveCanvasAsImage } from '@xaviw/canvas-poster/miniprogram'

const poster = new CanvasPoster({
  node: '#poster',
  width: 750,
  height: 1000,
}, componentThis)

await poster.draw([{ type: 'rect', width: 750, height: 1000, backgroundColor: '#fff' }])
```

宿主能力与常见回调形式不一致时，按需注入绘制或导出适配器：

```ts
const drawingAdapter = {
  resolveCanvas: async (input, component) => {
    const { node, width, height } = await queryCanvas(input, component)
    return { node, width, height, dpr: 3 }
  },
  createImage: canvas => canvas.createImage!(),
  loadFont: async (family, source) => loadFontFace(family, source),
}

const poster = new CanvasPoster({
  node: '#poster',
  drawingAdapter,
})

const exportAdapter = {
  async exportCanvas(canvas, options) {
    const filePath = await exportToFile(canvas, options)
    if (options.save)
      await saveToAlbum(filePath)
    return filePath
  },
}

const canvasNode = (await queryCanvas('#poster')).node
await saveCanvasAsImage(canvasNode, { exportAdapter })
```

小程序声明文件只使用 `MiniProgramCanvas`、`MiniProgramApiLike` 等结构类型，不要求安装 `miniprogram-api-typings`，也不会将某一家厂商类型泄漏给其他平台。

## Node.js 服务端导出

安装主包与官方可选后端：

```bash
pnpm add @xaviw/canvas-poster @napi-rs/canvas
```

每次导出创建独立的 Canvas 和 `CanvasPoster`，绘制完成后直接获得异步 `Buffer`：

```ts
import { CanvasPoster, createCanvas, exportCanvas } from '@xaviw/canvas-poster/node'

const canvas = createCanvas(750, 1000)
const poster = new CanvasPoster({ node: canvas, dpr: 2 })

await poster.draw([
  { type: 'rect', width: 750, height: 1000, backgroundColor: '#fff' },
  { type: 'image', src: './assets/cover.jpg', left: 40, top: 40, width: 670, height: 500, mode: 'aspectFill' },
  { type: 'text', content: '服务端 Poster', left: 40, top: 580, fontFamily: 'Poster', fontFamilySrc: './assets/poster.ttf' },
])

const png: Buffer = await exportCanvas(canvas)
const jpeg: Buffer = await exportCanvas(canvas, { type: 'image/jpeg', quality: 0.9 })
```

`exportCanvas` 只支持 `image/png` 和 `image/jpeg`，默认 PNG。JPEG 的 `quality` 必须满足 `0 < quality <= 1`，默认 1；PNG 接受但忽略该值。

Node.js 默认 `dpr` 为 1；显式 `dpr` 只放大输出像素尺寸，不改变逻辑布局。PNG 保留 Canvas 透明度，JPEG 不会自动铺设背景；需要不透明背景时先绘制矩形。`onClick` 配置可以复用，但服务端不会执行点击处理器。库不写文件，也不提供实例池或跨请求复用。

图片 `src` 保持字符串类型，支持本地路径、Data URL、可信 HTTP(S) URL和 SVG 字符串。`fontFamilySrc` 只支持本地字体文件；不提供时使用后端可见的系统字体。相对图片和字体路径均从 `process.cwd()` 解析。同一进程内，一个字体族名只能映射到一个规范化文件路径。Node.js 会让图片加载、显式字体注册和字体映射冲突直接拒绝 `draw()`，避免导出不完整 Poster。

Poster 配置应视为可信应用输入。调用服务负责 URL 白名单、SSRF 防护、超时、下载大小与资源限制。不同浏览器、小程序和 Node.js 渲染引擎不保证逐像素一致；需要可复现结果时应固定 `@napi-rs/canvas` 版本并部署相同字体文件。

## API

### `new CanvasPoster(options, componentThis?)`

`options` 包含 `node`、`nodeWidth`、`nodeHeight`、`width`、`height`、`debug`、`dpr`、`drawingAdapter` 与实例级自定义元素注册表 `elements`。Web 和小程序入口会注入默认绘制适配器；通用入口必须显式传入。选择器在小程序组件内使用时继续通过第二个参数传入组件实例。

### `poster.draw(elements)`

按数组顺序绘制。元素支持 `rect`、`ellipse`、`line`、`curve`、`image`、`text`，也支持接收实例上下文的同步或异步函数。配置元素保留 `id` / `relativeTo` 相对定位、`rotate`、`globalAlpha` 与 `onClick`。

相对定位循环会抛出明确错误。点击按绘制顺序从上到下命中，并正确处理显示尺寸缩放和元素旋转。

### 自定义元素

注册表键必须等于配置的 `type`，并且不能覆盖 `rect`、`ellipse`、`line`、`curve`、`image` 或 `text`。`CanvasPoster` 会从构造参数推导该实例的自定义配置；未注册的类型会使本次绘制失败。升级前已注册自定义 `curve` 处理器的项目需先将其改名。

```ts
import { CanvasPoster, layoutElement } from '@xaviw/canvas-poster/web'
import type { ElementHandler, PosterElementOptions, PosterPositionOptions } from '@xaviw/canvas-poster/web'

interface Badge extends PosterElementOptions<MouseEvent, HTMLCanvasElement>, PosterPositionOptions {
  type: 'badge'
  color: string
}

const badge: ElementHandler<Badge, HTMLCanvasElement> = (config, parent, { ctx }) => {
  const layout = layoutElement(config, parent, { width: 0, height: 0 }, constraints => ({
    width: constraints.availableWidth,
    height: 24,
    data: undefined,
  }))
  return {
    box: layout.box,
    render: () => {
      ctx.fillStyle = config.color
      ctx.fillRect(layout.box.x, layout.box.y, layout.box.width, layout.box.height)
    },
  }
}

const poster = new CanvasPoster({ node: canvas, elements: { badge } })
await poster.draw([{ type: 'badge', color: '#08f', left: 16, right: 16 }])
```

元素处理器接收配置、父元素盒与 `PosterInstanceOptions`，同步或异步返回 `{ box, render }`。核心根据最终元素盒统一处理 `relativeTo`、旋转、透明度、点击命中与调试框。`layoutElement` 是可选的公共纯函数；非盒状元素可以直接计算自己的元素盒。

数组中的同步或异步函数属于绘制命令，不是配置式元素，因此没有元素盒、相对定位、点击命中或调试框。

### `poster.measure(content)`

测量单段文本。Web 入口返回原生 `TextMetrics`，通用与小程序入口返回兼容结构 `TextMetricsLike`。

### `poster.measureHeight(text, maxWidth?)`

返回 `{ fullWidth, width, height }`。支持多段样式、Unicode 字素换行、行数限制和省略字符；缺少字体边界指标的小程序上下文会按字号回退。

### `poster.clickHandler(event)`

保留公开方法，可用于没有 DOM 点击事件系统的平台主动转发事件。事件至少需要 `offsetX` 和 `offsetY`。

### `poster.destroy()`

移除事件监听并释放实例持有的绘制配置。

### `saveCanvasAsImage(canvas, options?)`

支持 `type`、`quality`、`fileName` 与 `save: false`。浏览器默认触发下载，小程序默认导出后保存到相册；Web 和小程序入口会注入默认导出适配器，通用入口必须显式传入 `exportAdapter`。`revokeDelay: false` 可由调用方自行管理 Blob URL。

## 元素配置

- `rect`：定位、尺寸、背景、边框、圆角、阴影。
- `ellipse`：由定位和宽高形成的外接矩形定义，支持背景、边框和阴影；宽高相等时为正圆。
- `line`：两点或多点路径、闭合填充、虚线、连接样式。
- `curve`：从 `start` 开始连接多个二次或三次贝塞尔段，支持闭合填充、虚线、连接样式和阴影；控制点不会被自动平滑或修改。
- `image`：源裁切、`scaleToFill` / `aspectFit` / `aspectFill`、圆角、边框、阴影、水平或垂直翻转。
- `text`：字符串或多段样式、字体加载、换行、省略、对齐、描边、背景和装饰线。

定位与尺寸属性支持数值或响应式函数。响应式函数接收 `parentWidth`、`parentHeight`、`intrinsicWidth` 与 `intrinsicHeight`；圆角函数接收父容器尺寸以及最终的 `boxWidth`、`boxHeight`。

```ts
await poster.draw([{
  type: 'curve',
  start: [40, 180],
  segments: [
    { type: 'quadratic', control: [120, 20], end: [200, 180] },
    { type: 'cubic', control1: [260, 280], control2: [340, 80], end: [420, 180] },
  ],
  lineWidth: 4,
  lineColor: '#e05a47',
}])
```

每段从上一段终点继续，`closePath: true` 时连接最终终点与起点；同时设置 `backgroundColor` 才会填充闭合区域。

`undefined` 表示自动尺寸，显式 `0` 表示零尺寸。同时指定同一轴两侧间距且未指定尺寸时，元素会在两侧之间拉伸；指定尺寸时起始边优先。矩形自动填充剩余空间，图片按固有比例补全未约束轴，文本对齐只作用于最终文本盒内部。最终元素盒同时用于相对定位、旋转、调试框和点击命中。

## 开发验证

```bash
pnpm typecheck
pnpm test:coverage
pnpm build
pnpm test:types
pnpm pack:check
```

测试按 PC 浏览器、移动浏览器和多小程序宿主组织，并覆盖配置元素、导出、平台降级路径与发布声明消费。
