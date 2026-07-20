# 实现 deep position module

Type: task
Status: resolved

## Scope

按 `../spec.md` 建立统一布局 seam，迁移矩形、图片和文本，更新公开类型、测试与 README。

## Answer

- 新增内部 `src/layout/` seam，统一动态值求值、固定约束、自动测量与轴向定位。
- 矩形、图片、文本改为准备、测量、绘制职责，不再自行解释 `left/right/top/bottom/width/height`。
- 核心改用类型安全的元素调度层，移除插件注册表的 `as any` 调用。
- 删除旧 `src/utils/position.ts` 与 `ValueByContainer` 系列类型。
- 定位回调统一使用父容器与固有尺寸上下文，圆角回调使用最终盒上下文。
- 文本显式宽度形成统一元素盒，供对齐、相对定位、旋转、调试框和点击命中使用。
- `pnpm prepublishOnly` 通过：73 项测试，语句覆盖率 93.19%，分支覆盖率 86.24%。

## Comments

- 2026-07-20：用户确认仓库未发布，接受完整 breaking redesign 与建议方案。
