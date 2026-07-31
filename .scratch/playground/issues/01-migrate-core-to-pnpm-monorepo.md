# 01 — 迁移核心库到 pnpm monorepo

**What to build:** 将现有核心库完整迁入 pnpm monorepo 的独立 package，并以 `@xaviw/canvas-poster` 名称继续提供相同公共能力。仓库根目录只协调 workspace，已有核心构建、测试、类型消费和发布检查在迁移后仍可使用。

**Blocked by:** None — can start immediately

**Status:** resolved

- [x] 仓库根 package 为私有 workspace 协调者，核心库为可独立发布的 package。
- [x] 核心 package 名称为 `@xaviw/canvas-poster`、版本为 `1.0.0`，所有旧包名引用均已替换且不提供兼容别名。
- [x] 根目录 `pnpm build` 仍只构建核心库，不隐式构建未来的 Playground。
- [x] 通用、Web、小程序和 Node.js 公共入口及其 ESM、CommonJS、声明产物保持不变。
- [x] 现有 lint、类型检查、Vitest、覆盖率、公共类型消费、构建和打包检查全部通过。
- [x] 发布包只包含核心产物与核心文档，不包含仓库级文档或未来 Playground 产物。

## Answer

核心库已迁移到独立 workspace package 并更名为 `@xaviw/canvas-poster`。根命令保持核心包职责，完整 `prepublishOnly` 通过 97 项测试、覆盖率、构建、声明消费与打包检查。
