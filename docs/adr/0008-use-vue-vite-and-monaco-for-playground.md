# ADR-0008：使用 Vue、Vite 与 Monaco 构建 Playground

Playground 使用 Vue 3 管理编辑器、图层、表单与预览之间的交互状态，使用 Vite 构建可部署到 GitHub Pages 的静态站点，并直接集成 Monaco Editor 提供 JavaScript 编辑与智能提示。拖拽采用浏览器原生 API；首版不引入状态管理、路由、UI 组件库或拖拽库，避免为单页工具增加无必要的框架层。
