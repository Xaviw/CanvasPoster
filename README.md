# CanvasPoster

基于 TypeScript、Rollup 和 Vitest 的跨端 Canvas 海报绘制库。支持 PC / 移动浏览器，以及微信、QQ、抖音、百度、支付宝、快手、京东、小红书等小程序宿主；非标准宿主可通过统一适配器接入。

## 安装

```bash
pnpm add @function-kit/canvas-poster
```

按运行平台选择入口，可获得更准确且互不污染的类型提示：

```ts
import { CanvasPoster } from '@function-kit/canvas-poster/web'
// import { CanvasPoster } from '@function-kit/canvas-poster/miniprogram'
```

通用入口 `@function-kit/canvas-poster` 使用不依赖 DOM 或厂商命名空间的结构类型，适合跨端源码共享。

## 浏览器

```ts
import { CanvasPoster, saveCanvasAsImage } from '@function-kit/canvas-poster/web'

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
import { CanvasPoster, saveCanvasAsImage } from '@function-kit/canvas-poster/miniprogram'

const poster = new CanvasPoster({
  node: '#poster',
  width: 750,
  height: 1000,
}, componentThis)

await poster.draw([{ type: 'rect', width: 750, height: 1000, backgroundColor: '#fff' }])
```

宿主 API 与常见回调形式不一致时，注入归一化适配器：

```ts
const poster = new CanvasPoster({
  node: '#poster',
  adapter: {
    kind: 'miniprogram',
    platform: 'unknown',
    selectCanvas: async selector => queryCanvas(selector),
    getPixelRatio: () => 3,
    createImage: canvas => canvas.createImage!(),
    exportCanvas: async (canvas, options) => exportToFile(canvas, options),
    saveImage: async filePath => saveToAlbum(filePath),
  },
})
```

小程序声明文件只使用 `MiniProgramCanvas`、`MiniProgramApiLike` 等结构类型，不要求安装 `miniprogram-api-typings`，也不会将某一家厂商类型泄漏给其他平台。

## API

### `new CanvasPoster(options, componentThis?)`

`options` 保留原 API：`node`、`nodeWidth`、`nodeHeight`、`width`、`height`、`debug`、`dpr`；新增可选 `adapter`。选择器在小程序组件内使用时继续通过第二个参数传入组件实例。

### `poster.draw(elements)`

按数组顺序绘制。元素支持 `rect`、`line`、`image`、`text`，也支持接收实例上下文的同步或异步函数。配置元素保留 `id` / `relativeTo` 相对定位、`rotate`、`globalAlpha` 与 `onClick`。

相对定位循环会抛出明确错误。点击按绘制顺序从上到下命中，并正确处理显示尺寸缩放和元素旋转。

### `poster.measure(content)`

测量单段文本。Web 入口返回原生 `TextMetrics`，通用与小程序入口返回兼容结构 `TextMetricsLike`。

### `poster.measureHeight(text, maxWidth?)`

返回 `{ fullWidth, width, height }`。支持多段样式、Unicode 字素换行、行数限制和省略字符；缺少字体边界指标的小程序上下文会按字号回退。

### `poster.clickHandler(event)`

保留公开方法，可用于没有 DOM 点击事件系统的平台主动转发事件。事件至少需要 `offsetX` 和 `offsetY`。

### `poster.destroy()`

移除事件监听并释放实例持有的绘制配置。

### `saveCanvasAsImage(canvas, options?)`

保留 `type`、`quality`、`fileName`。浏览器默认触发下载，小程序默认导出后保存到相册；新增 `save: false` 可只导出，`adapter` 可覆盖宿主能力，`revokeDelay: false` 可由调用方自行管理 Blob URL。

## 元素配置

- `rect`：定位、尺寸、背景、边框、圆角、阴影。
- `line`：两点或多点路径、闭合填充、虚线、连接样式。
- `image`：源裁切、`scaleToFill` / `aspectFit` / `aspectFill`、圆角、边框、阴影、水平或垂直翻转。
- `text`：字符串或多段样式、字体加载、换行、省略、对齐、描边、背景和装饰线。

定位与尺寸属性支持数值或响应式函数。图片属性函数额外接收自身原始宽高。

## 开发验证

```bash
pnpm typecheck
pnpm test:coverage
pnpm build
pnpm test:types
pnpm pack:check
```

测试按 PC 浏览器、移动浏览器和多小程序宿主组织，并覆盖配置元素、导出、平台降级路径与发布声明消费。
