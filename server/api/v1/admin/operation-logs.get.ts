// 操作日志分页筛选，鉴权与分页结构由后端保证。
export default defineEventHandler((event) => handleV1Proxy(event, "admin/operation-logs"))
