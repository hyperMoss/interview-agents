# 契约

请求与响应 schema 统一定义于 packages/contracts/src/（核心面试流程见 packages/contracts/src/index.ts，各扩展域按模块拆分）；公开、运行时和事件版本为 v1。

GET /api/v1/interviews；POST /api/v1/interviews；GET /api/v1/interviews/:id；POST /api/v1/interviews/:id/answers；POST /api/v1/interviews/:id/cancel；DELETE /api/v1/interviews/:id。

提交后返回 preparing/evaluating；前端查询终态。答案 requestId 用于幂等，revision 防止旧页面提交。非归属资源统一 404；冲突 409；字段验证 400。内部 POST /internal/v1/generate 验证服务身份与结构输出。

只读 JD 语料接口：GET /api/v1/career/jd-corpus?source=all|crawl_task|boss_inbox（默认 all，非法取值返回 400；来源筛选与响应 schema 位于 packages/contracts/src/career-insights.ts）。从签名身份取得 owner 并禁用缓存（Cache-Control: no-store），仅读取当前 owner 已保存的岗位与会话 JD 快照（不触发浏览器自动化或模型调用）；响应包含去重后的 items 与 stats（单次最多返回 1000 条去重岗位，stats.totalUniquePostings、stats.returnedPostings 与 stats.truncated 标明去重总数、实际返回数与是否按上限截断）。

BOSS 自动化模式切换接口：PATCH /api/v1/career/boss/session/automation-mode（请求与响应 schema 位于 packages/contracts/src/career.ts，须带 requestId、mode 与 confirmed=true，仅作用于当前签名身份 owner 并持久化至本机 SQLite，不修改 .env，不自动打开浏览器或绕过站点验证）。
