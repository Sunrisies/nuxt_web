// 创建备份（管理员），请求体 { note?: string }。
export default defineEventHandler((event) => handleV1Proxy(event, "admin/backups"))
