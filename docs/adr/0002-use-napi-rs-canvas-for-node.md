# ADR-0002：Node.js 使用 @napi-rs/canvas

Status: Accepted
Date: 2026-07-20

服务端导出选择 `@napi-rs/canvas` 作为唯一官方支持的 Canvas 后端。它提供项目所需的 Canvas、图片、字体和 Buffer 编码能力，并以预编译二进制覆盖常见服务器平台，不要求部署环境安装 Cairo、Pango 等系统库；渲染后端会影响像素结果、字体行为和部署方式，因此统一选型比允许多个官方后端更可控。该后端作为可选 peer dependency 交付，由 Node.js 使用者显式安装，避免只使用 Web 或小程序入口的使用者也安装原生二进制；项目保持单包并提供 `./node` 子路径，不为此拆分扩展包。

## Rejected Alternatives

- `canvas`：社区体量更大，但未命中预编译环境时需要 Cairo、Pango 等系统依赖。
- `skia-canvas`：能力满足需求，但异步编码与线程池模型超出当前服务端导出的最小范围。

## Consequences

- Node.js 的 `fontFamilySrc` 只支持本地字体文件路径，不在绘制期间下载远程字体。
- 字体注册表是进程级状态；同一 `fontFamily` 重复使用同一路径时复用，映射到不同规范化路径时绘制失败。
