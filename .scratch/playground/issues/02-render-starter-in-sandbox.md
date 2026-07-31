# 02 — 在隔离沙箱中渲染内置示例

**What to build:** 提供可启动的 Vue/Vite Playground，使开发者首次打开时能在无同源权限的预览沙箱中看到由 workspace 核心包绘制的完整示例，并建立可信的父页面与沙箱通信边界。

**Blocked by:** 01 — 迁移核心库到 pnpm monorepo

**Status:** resolved

- [x] 私有 Playground package 可通过独立开发命令启动，并通过独立生产命令构建。
- [x] 首次页面展示 `750 × 1000` 示例，覆盖矩形、图片、文本和线条，图片来自 Playground 自带资源。
- [x] 预览代码运行在不含 `allow-same-origin` 权限的 iframe 中，无法读取父页面 DOM、存储或凭据。
- [x] 父页面验证初始消息来源后使用私有消息端口通信，配置伪造或畸形消息不会改变应用状态。
- [x] 求值或绘制异常以及 `console.error` 能从沙箱传回父页面，同时仍出现在浏览器控制台。
- [x] 消息携带修订标识，过期的异步绘制结果不能覆盖较新结果。
- [x] 成功绘制后才替换当前预览，失败时不会展示半绘制画面。
- [x] Playwright 冒烟测试通过用户可见结果确认示例成功渲染。

## Answer

Playground 已能独立构建并在无同源权限的沙箱中使用 workspace 核心包绘制完整示例。私有消息端口、伪造消息拒绝、修订淘汰、错误转发和成功后替换均有 Vitest 或 Playwright 验证。
