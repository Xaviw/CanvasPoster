# 深化平台 module

## 目标

将平台差异集中到两个 deep interface，核心绘制与导出流程不再读取浏览器或小程序全局对象，也不再解释可选 capability 与 fallback。

## 决策

- 项目尚未发布，允许 breaking change，不兼容旧 `CanvasPlatformAdapter`。
- `DrawingPlatformAdapter` 负责解析 Canvas 默认信息，并提供宿主图片与字体能力。
- `ExportPlatformAdapter` 负责完整导出、下载或保存及 Blob URL 清理。
- 通用入口要求显式传入对应 adapter。
- Web 入口注入浏览器默认 adapter。
- 小程序入口识别已支持宿主并注入默认 adapter。
- 缺少 Canvas 选择、图片创建、导出或保存能力时明确失败。
- 图片或字体加载失败不阻断整张海报绘制。
- 图片与字体缓存保留在元素 module，不新增通用缓存。

## 公开 seam

1. `CanvasPoster` 通过 `DrawingPlatformAdapter` 初始化并绘制。
2. `saveCanvasAsImage` 通过 `ExportPlatformAdapter` 导出。

## 验收标准

- `src/core/`、`src/elements/` 与通用导出流程不读取 `document`、`Image`、`FontFace` 或小程序宿主全局对象。
- 通用入口缺少 adapter 时由类型检查阻止；运行时绕过类型仍得到明确错误。
- Web 与小程序入口保持无需手工传入内置 adapter 的常用用法。
- browser 与 miniprogram 各自实现绘制和导出 interface。
- 原有绘制、资源失败、导出、保存与回收行为测试继续通过。
- 公共消费者类型测试覆盖通用、Web 与小程序入口。

## 非目标

- 不合并图片与字体缓存。
- 不重构元素 module interface。
- 不调整定位 module。
