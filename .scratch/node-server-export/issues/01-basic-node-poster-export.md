# 01 — 打通 Node.js 基础 Poster 导出

**What to build:** 让 Node.js 使用者从官方入口创建 Canvas，使用现有 `CanvasPoster` 绘制基础 Poster，并异步获得默认 PNG `Buffer`，无需自行实现平台适配器。

**Blocked by:** None — can start immediately

**Status:** resolved

- [x] 安装主包与可选 `@napi-rs/canvas` peer 后，Node.js 使用者可以从 `/node` 入口导入 `CanvasPoster`、`createCanvas` 和 `exportCanvas`。
- [x] `@napi-rs/canvas` 的 peer 兼容范围为 `^1.0.2`，项目开发与集成测试固定使用 `1.0.2`。
- [x] 使用真实原生 Canvas 绘制基础矩形和系统字体文本后，默认导出得到具有有效 PNG 文件签名的 `Buffer`。
- [x] `exportCanvas` 只提供异步 API，不写文件或创建临时文件。
- [x] 新增公共类型仅限 `NodeCanvas`、`NodePosterOptions` 和 `NodeExportOptions`，不公开 Node.js 适配器工厂或后端完整 API。
- [x] Node.js 构造参数要求真实 Canvas 节点，不接受选择器字符串；自定义后端继续通过通用入口接入。
- [x] ESM、CommonJS 和类型声明均发布 `/node` 子路径，并保持 Node.js 20.19.0 的现有最低版本要求。
- [x] Node.js 包消费者在不包含 DOM 声明的 TypeScript 配置下可以完成类型检查。
- [x] 只导入通用、Web 或小程序入口不会加载或公开原生 Node.js 后端。
- [x] 未安装可选 peer 时保留 Node.js 标准模块缺失错误，不增加动态加载层。

## Answer

- 新增窄 Node.js 公共入口，以真实 `@napi-rs/canvas` 创建 Canvas、复用核心绘制流程并异步导出 PNG `Buffer`。
- 发布 ESM、CommonJS 与声明子路径；Node 消费者类型检查不依赖 DOM，客户端入口不引用原生后端。
- `@napi-rs/canvas` 以可选 peer `^1.0.2` 交付，开发环境固定为 `1.0.2`。
- 验证通过：79 项测试、源码与四个消费者类型检查、lint、build、ESM/CJS 产物执行及 dry-run 打包。

## Comments

- 2026-07-20：按真实 Node 公共入口与无 DOM 发布消费者两个已确认测试接缝完成 TDD。
