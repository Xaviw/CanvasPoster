# ADR-0007：在跨源沙箱中执行 Playground 配置

Playground 在不授予 `allow-same-origin` 的沙箱 `iframe` 中执行 JavaScript 配置表达式并渲染预览。父页面验证初始 `postMessage` 的来源后向可信运行时移交私有 `MessageChannel`，后续配置、图层投影、选择和诊断只通过该端口交换；父页面不再接受 iframe 的普通窗口消息，避免同一 iframe 中的不可信配置伪造协议响应。沙箱同时转发求值、绘制异常和 `console.error`，使浏览器模式下未拒绝 `draw()` 的核心错误也能进入诊断区。该边界允许核心包支持的函数值运行，同时阻止配置访问父页面的 DOM、存储和凭据；配置中的 `onClick` 因此只能影响预览沙箱，不能直接控制 Playground UI。
