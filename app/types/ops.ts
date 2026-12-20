/**
 * P0 运维相关类型，字段对应后端 SYNC_LOG 2026-12-20 契约。
 */

/** 待发布（定时发布）列表条目，publish_time / updated_at 为北京时间字符串。 */
export interface ScheduledPost {
  id: number
  uuid: string
  title: string
  status: 0
  publish_time: string
  updated_at: string
}

/** 操作日志条目；detail 为后端自由结构，时间字符串为北京时间。 */
export interface OperationLog {
  id: number
  operator_id: number | null
  operator_name: string
  action: string
  target_type: string
  target_id: string | null
  detail: Record<string, unknown> | null
  ip: string | null
  created_at: string
}

/** 备份记录；size 为归档字节数。 */
export interface Backup {
  id: number
  filename: string
  size: number
  note: string | null
  created_by: number | null
  created_at: string
}

/** 恢复备份请求；必须 confirm=true 且 confirmation_phrase="RESTORE"。 */
export interface RestoreBackupRequest {
  confirm: boolean
  confirmation_phrase: string
  pre_backup?: boolean
}

/** 恢复备份响应。 */
export interface RestoreBackupResult {
  backup_id: number
  pre_backup_id: number | null
  restored_tables: number
  restored_files: number
}

/** 回收站批量操作结果（列表元素为文章 uuid）。 */
export interface BatchPostResult {
  succeeded: string[]
  failed: string[]
  duplicates: string[]
}

/** 云端草稿状态（GET draft 响应），updated_at 为无损 RFC3339 北京时间字符串（如 2026-12-20T11:30:00.123456+08:00），同时作为乐观锁版本号原样回传。 */
export interface DraftStatus {
  uuid: string
  status: 0
  updated_at: string
  title: string
  markdowncontent: string
  content: string
}

/** PUT draft 请求体；version 原样取 GET draft 返回的 RFC3339 updated_at（含微秒与 +08:00），不可截断。 */
export interface SaveDraftRequest {
  markdowncontent: string
  content?: string
  title?: string
  summary?: string
  cover_image?: string
  category_id?: number
  tag_ids?: number[]
  version: string
}
