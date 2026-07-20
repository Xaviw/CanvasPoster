# Issue 跟踪：本地 Markdown

本仓库的 Issue 和规格说明存放在 `.scratch/` 下的 Markdown 文件中。

## 约定

- 每个功能使用一个目录：`.scratch/<feature-slug>/`
- 规格说明为 `.scratch/<feature-slug>/spec.md`
- 每个实施任务单独存放在 `.scratch/<feature-slug>/issues/<NN>-<slug>.md`
- 任务从 `01` 开始编号，不使用合并的任务文件
- 评论和讨论记录追加到文件底部的 `## Comments` 标题下

## 当 skill 要求“发布到 Issue 跟踪器”时

在 `.scratch/<feature-slug>/` 下创建新文件，并按需创建目录。

## 当 skill 要求“获取相关任务”时

读取引用路径对应的文件。用户通常会直接提供文件路径或任务编号。

## Wayfinding 操作

供 `/wayfinder` 使用。一个 map 文件对应多个子任务文件。

- **Map**：`.scratch/<effort>/map.md`，记录 Notes、Decisions-so-far 和 Fog
- **子任务**：`.scratch/<effort>/issues/NN-<slug>.md`，从 `01` 开始编号
- **类型**：通过 `Type:` 记录 `research`、`prototype`、`grilling` 或 `task`
- **状态**：通过 `Status:` 记录 `claimed` 或 `resolved`
- **阻塞**：在文件顶部附近使用 `Blocked by: NN, NN`
- **Frontier**：扫描开放、未阻塞且未认领的任务，编号最小者优先
- **认领**：开始工作前将 `Status:` 设置为 `claimed` 并保存
- **完成**：在 `## Answer` 下追加答案，将状态改为 `resolved`，再把摘要和链接追加到 `map.md` 的 Decisions-so-far
