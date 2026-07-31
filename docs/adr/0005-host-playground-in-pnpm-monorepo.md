# ADR-0005：在 pnpm monorepo 中托管 Playground

将仓库调整为 pnpm monorepo：核心库作为 `@xaviw/canvas-poster` 独立发布，Playground 作为私有包 `@xaviw/canvas-poster-playground` 通过 `workspace:*` 依赖核心库。两者拥有各自的构建入口和产物，核心库的构建与发布不触发 Playground；根目录 `pnpm build` 仍只构建核心库，Playground 使用独立的开发与构建命令。GitHub Pages 流程可以按依赖顺序先构建核心库，再单独构建 Playground。Playground 自行维护表单字段、默认值和编辑器提示，核心库不为编辑功能新增运行时元数据或专用 API。
