# 12 — 发布 Playground 到 GitHub Pages

**What to build:** 建立可重复的生产质量门槛和 GitHub Pages 发布流程，使通过检查的 `main` 分支能够自动或手动部署独立 Playground 静态站点。

**Blocked by:** 11 — 完成窄屏和键盘工作流

**Status:** resolved

- [x] Playground 生产构建使用 `/CanvasPoster/` 基础路径，主应用、Monaco worker、沙箱入口和内置资源均从该路径正确加载。
- [x] 部署工作流在 `main` 推送后运行，并支持手动触发。
- [x] 工作流依次完成 workspace lint、类型检查、Vitest、Playwright、核心覆盖率、核心构建、公共类型消费和 Playground 构建。
- [x] 任一质量检查失败时不部署。
- [x] 工作流显式先构建核心、再构建 Playground，只上传 Playground 静态产物。
- [x] 核心包的本地构建和 npm 发布流程不触发 Playground 构建或包含 Playground 产物。
- [x] Playwright 在生产基础路径下验证页面、沙箱、Monaco 和内置图片均可用。
- [x] 成功发布后的站点地址为 `https://xaviw.github.io/CanvasPoster/`。
