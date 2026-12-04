# 项目工作约定

@/Users/gooingyu/.codex/RTK.md

先读 `docs/generated/AGENTS.generated.md` 与能力矩阵。开发对应任务时按 `docs/context/index.json` 加载最小上下文。

业务请求由 NestJS 授权；共享契约位于 packages/contracts。API/Worker 的业务模块是 app 表唯一写入边界，Agent 只写 agent_runtime。spec 是能力来源；新增能力先改变 spec 与解析计划，再实现和验证。

开发或验收软件工厂、跨项目复盘时读取 `skills/software-factory/SKILL.md`。核心文档工厂只生成设计上下文与配置索引；不要把 planned 能力描述成已经接通。

真实环境文件和简历资料不进入公开报告或经验库。测试固定 fixture 不代表真实用户经历或多个已交付项目。

算法编程练习、Hot 100 选题或解法复盘时，读取 `skills/algorithm-practice/SKILL.md`。网页、题单工具与 skill 共用同一份题目数据。

## 6. Multi-Agent Routing (Antigravity + Codex)

- 默认由当前 Antigravity (agy) 负责：需求拆解、架构方案设计、跨文件/跨仓库阅读理解、进度协调与最终验收。
- 以下任务优先委派给 Codex（模型优先选 `gpt-6.2-sol`）：复杂 Bug 根因定位与修复、核心逻辑编写/重构、单元测试编写与修复、合并前独立 Code Review。
- 委派方式：始终使用 T3 Code 的 `delegate_task` 工具，且固定使用 `mode: "async"`；发起委派后立即结束当前轮次，等待子任务完成自动唤醒，不要同步轮询等待。
- 兜底：若当前会话未暴露 `delegate_task` 工具，再改用终端 `codex exec` 执行，并明确告知我。

## 7. Git 提交与 PR 约定（T3 Code）

- 默认在当前 worktree 独立分支提交，禁止直接向 `main` 推送或使用 `--force` / `--no-verify`。
- 口令约定：
  - 「提交代码」：仅执行本地 `git commit`（不推送）。
  - 「提交并提 PR」：本地 `git commit` 后使用 `pull_request_create` 推送分支、创建 PR 并关联当前线程。
  - 「盯 PR / 等合入」：需要等待 CI 时调用 `watch_pull_request`，不轮询等待。
- 提交前门禁：
  1. 只精确 `git add` 本次任务改动的文件，严禁 `git add -A` / `git add .`；
  2. 核对 `git diff --cached`，确保不含 `.env`、`.local/`、真实简历/凭据及无关工作区脏改动；
  3. 确认最终代码已通过 `pnpm build`、`pnpm test` 与 `git diff --check`；核心逻辑改动提交前已完成独立 Code Review；
  4. 使用 Conventional Commits（如 `fix(career): ...`），提交后汇报分支名、commit SHA、变更文件清单及未纳入提交的文件。
