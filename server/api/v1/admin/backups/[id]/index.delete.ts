// 删除备份（管理员），删除记录及归档文件；与下载/恢复共用统一转发与鉴权。
export default defineEventHandler((event) => {
  const id = getRouterParam(event, "id")
  if (!id) throw createError({ statusCode: 400, statusMessage: "缺少备份 ID" })
  return handleV1Proxy(event, `admin/backups/${encodeURIComponent(id)}`)
})
