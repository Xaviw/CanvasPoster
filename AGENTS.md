# 仓库指南

## 项目结构与模块组织

仓库使用 pnpm monorepo。核心库位于 `packages/canvas-poster/`，其源码位于 `packages/canvas-poster/src/`。`src/core/` 包含 `CanvasPoster` 的核心流程，`src/elements/` 实现各类绘制元素，`src/platform/` 隔离浏览器与小程序平台逻辑。共享类型和工具分别放在 `src/types/` 与 `src/utils/`。公共入口为 `src/index.ts`、`src/web.ts` 和 `src/miniprogram.ts`。

核心测试位于 `packages/canvas-poster/tests/`，可复用的 Canvas 模拟对象放在 `tests/helpers/`，包消费者类型检查放在 `tests/types/`。核心构建清理脚本位于 `packages/canvas-poster/scripts/`。不要提交生成的 `dist/`、`.build/` 和 `coverage/` 目录。

## 构建、测试与开发命令

使用 Node.js 20.19 或更高版本和 pnpm 11.15；开发环境通过 mise 管理工具版本。

- `pnpm install`：根据锁文件安装依赖。
- `pnpm typecheck`：检查源码和测试的 TypeScript 类型，不生成文件。
- `pnpm lint`：运行 oxlint，并将警告视为错误。
- `pnpm test`：单次运行 Vitest 测试套件。
- `pnpm test:coverage`：运行测试并检查覆盖率阈值。
- `pnpm build`：在 `dist/` 生成 ESM、CommonJS 和类型声明文件。
- `pnpm test:types`：验证 Web 与小程序公共类型接口。
- `pnpm prepublishOnly`：运行完整的发布前检查。

## 编码风格与命名约定

遵循现有 TypeScript 风格：使用两个空格缩进、单引号、无分号，多行声明保留尾随逗号。类和接口使用 `PascalCase`，函数和变量使用 `camelCase`，目录名使用小写。平台特有逻辑应封装在现有适配器后，避免向共享入口泄漏 DOM 或厂商专属小程序类型。提交前运行 `pnpm lint` 和 `pnpm typecheck`。

## 测试指南

核心 Vitest 在 Node 环境中运行，并发现 `packages/canvas-poster/tests/**/*.test.ts`。按行为或平台命名测试，例如 `CanvasPoster.web.test.ts`。为每个变更分支添加能够复现问题的最小回归测试。行、函数和语句覆盖率不得低于 85%，分支覆盖率不得低于 75%。修改公共类型时，还需更新核心 package 的 `tests/types/` 消费者用例。

## 提交与拉取请求指南

提交采用 Conventional Commits 风格（如 `feat: 初始化 CanvasPoster 包`）。使用简洁、祈使式主题，例如 `fix: 绘制失败后保留点击映射`。拉取请求应说明行为变化和受影响平台，关联相关 Issue，并列出已执行的验证命令。仅当 Canvas 渲染结果变化时提供前后对比图。

## Agent skills

### Issue tracker

Issue 使用 `.scratch/<feature>/` 下的本地 Markdown 文件管理。详见 `docs/agents/issue-tracker.md`。

### Domain docs

采用 single-context 领域文档布局。详见 `docs/agents/domain.md`。
