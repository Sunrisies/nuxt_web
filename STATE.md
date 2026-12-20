# 博客前端
- 目标：发布到生产并验证图片自动转 WebP（上一轮已完成上线）。
- 本轮：完成 P0 五项前端接入（BFF、类型、待发布列表、云端草稿自动保存、回收站批量、操作日志页、备份管理页），并按后端 11:06 契约修正草稿 version 透传、接入备份删除。

## 生产发布（2026-12-20 14:51 完成）
- 线上版本：`0.0.30-20261220-144652`（容器 `web_nuxt`，宿主 441:3000，`--init` / `restart always` / `bridge`+`webnet` / `--env-file /home/docker/nuxt/.env`）。
- 回滚点：`web_nuxt-rollback-0.0.30-20261220-144652`（镜像 `web_nuxt:0.0.29-20261220-091859`，上一版原容器）；更早的 `web_nuxt-rollback-0.0.29-20261220-091859`（0.0.28）、`web_nuxt-rollback-0.0.22` 均保留未删。
- 发布流程：本机 `docker build --platform linux/amd64`（106s）→ save/scp/load → 候选容器 `web_nuxt-candidate-$RELEASE` 临时端口 32769 验收全过 → 停旧容器并改名 rollback → 起新容器占用 441 → `/api/ready` 2s 就绪 → 删除候选容器。
- 线上验证（https://sunrise1024.top）全过：`/api/ready`、`/api/health`、首页、`/timeline`、`/admin/login`、`/admin/posts`、`/admin/operation-logs`、`/admin/backups`、`/rss.xml` 均 200；后端版本接口 `https://api.sunrise1024.top/api/v1/version` = `0.1.23-20261220-134151`。
- 新接口匿名状态码（无 cookie，均 401 而非 404，确认新产物生效）：`GET /api/v1/admin/posts/scheduled`、`GET /api/v1/admin/operation-logs`、`GET /api/v1/admin/backups`、`POST /api/v1/posts/batch/restore|purge`、`GET /api/v1/posts/{uuid}/draft`、`GET /api/v1/admin/backups/{id}/download`、`POST /api/v1/admin/backups/{id}/restore`、`DELETE /api/v1/admin/backups/{id}`、匿名 `POST /api/v1/images/upload`。客户端 JS（BnoEk04Q/BowcMa9p/zERGFfv7.js）含 `operation-logs`/`backups`/`/api/v1/admin/backups` 字符串。
- 提交：`2add2a5`（`feat: P0 publishing ops ...`，无 `[deploy]` 标记），已 push origin/main，`git status --short` 干净。部署 tar 与 `.gitignore` 已处理（tar 不入仓库）。
- 发布前检查：`pnpm build` 通过；`git diff --check` 0；eslint 全仓 14 个上一轮遗留错误（本轮改动文件 0 错误）；未把 .env/.nuxt/.output/node_modules/tar 打进镜像或提交。

## 本轮新增/修改
- `server/utils/proxy-v1.ts`（新）：统一 BFF 转发，透传 cookie/IP、跨域防护、下载响应头。
- `server/api/v1/[...path].ts`：改为调用统一转发；另新增专用 BFF 路由：
  `GET /api/v1/admin/posts/scheduled`、`GET /api/v1/admin/operation-logs`、`GET/POST /api/v1/admin/backups`、
  `GET /api/v1/admin/backups/[id]/download`、`POST /api/v1/admin/backups/[id]/restore`、
  `POST /api/v1/posts/batch/restore|purge`、`GET/PUT /api/v1/posts/[uuid]/draft`。
- `app/types/ops.ts`（新）：ScheduledPost / OperationLog / Backup / RestoreBackup* / BatchPostResult / DraftStatus / SaveDraftRequest。
- `app/pages/admin/posts/index.vue`：待发布区块、列表「待发布」标识、回收站全选/反选/批量恢复/批量彻底删除 + 二次确认与结果展示。
- `app/components/admin/ArticleEditor.vue`：打开草稿 GET draft 取 version，15s 静默 PUT 自动保存，409 展示冲突并让用户选择「用云端 / 保留本地重存」；本地草稿兜底保留。
- `app/utils/article-editor.ts`：`draftVersionFromUpdatedAt()` 现原样透传后端 RFC3339 北京时间（含 +08:00 与微秒），不做截断/时区换算；`app/types/ops.ts` 相关注释同步更新。
- `app/pages/admin/operation-logs.vue`（新）、`app/pages/admin/backups.vue`（新）；`app/layouts/admin.vue` 加侧边栏入口。
- 新增 `server/api/v1/admin/backups/[id]/index.delete.ts`；备份页加删除入口（二次确认 + 失败提示 + 刷新列表）。
- `../SYNC_LOG.md`：追加两条前端变更条目，last_read 更新为 2026-12-20 11:07。

## 验证结果
- `pnpm build`：通过。
- `pnpm test:contracts` / `test:authoring` / `scripts/test-post-trash.mjs`：通过。
- `pnpm lint`：本轮改动文件无错误；仓库整体仍失败，剩 14 个上一轮遗留错误（seo-analyzer.vue 6 个 any + 1 未用、seo/optimize.post.ts 3 个 any、server/utils/csdn.ts / public-content.ts / seo-post.ts、scripts/test-local-acceptance.mjs），这些文件本轮未改。
- `pnpm test:local`：失败（需要独立的 127.0.0.1:39158 本地部署，当前未启动），与本轮改动无关。
- `pnpm test:performance`：可跑通并输出报告。

## 本地端到端联调（2026-12-20 11:20）
- 已用独立 PG 库 + 后端 + Nuxt BFF 生产构建产物跑通 P0 五项，A~E 共 65/65 断言通过；草稿 RFC3339 版本号原样透传、409 冲突、`DELETE /admin/backups/{id}` 均在真实链路确认可用。
- 后端联调中发现并修复了路由注册冲突（`/v1/posts` scope 吞掉裸列表/批量/草稿路由）与无 pg_dump 时备份恢复 SQL 字面量/幂等问题；前端无需改动，SYNC_LOG [2026-12-20 11:20]。

## 未完成 / 待 owner 或后端处理（已发布，下列为后续优化项）
- 草稿版本号精度疑点已由后端 11:06 修复（`updated_at` 改为无损 RFC3339），前端已按新契约原样透传；已在 11:20 端到端联调确认。
- `DELETE /api/v1/admin/backups/{id}` 后端已注册、前端已接入；已在 11:20 端到端联调确认。
- 生产需建 `operation_logs` / `backups` 两表；确认 pg_dump 存在；多实例定时任务与备份本地落盘策略需评估。
- ~~未提交 / 未 push / 未部署（按要求）。~~ 已于 2026-12-20 14:51 全部发布上线。

## 下一步
- 本轮已完成发布，无阻塞项。后续可选：后台登录态下的完整图片上传/草稿冲突/备份删除真机端到端验收（生产仅做匿名 401 校验，未做破坏性操作）。
