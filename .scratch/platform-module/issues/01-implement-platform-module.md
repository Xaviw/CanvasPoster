# 实现 deep platform module

Type: task
Status: resolved

## Scope

按 `../spec.md` 拆分绘制与导出 adapter，迁移三个公共入口、测试和 README。

## Answer

- 新增 `DrawingPlatformAdapter` 与 `ExportPlatformAdapter` 两个 deep interface。
- 通用入口强制显式依赖，Web 与小程序入口注入默认 adapter。
- 删除旧 `CanvasPlatformAdapter`、统一工厂和 `src/platform/resolve.ts`。
- 核心、元素与通用导出不再读取平台全局或执行跨 seam fallback。
- 增加 adapter contract、入口参数边界和三个发布入口的消费者类型测试。
- `pnpm prepublishOnly` 通过：66 项测试，语句覆盖率 92.72%。

## Comments

- 2026-07-20：用户确认允许 breaking change，并接受 adapter 拆分、入口注入与失败语义。
