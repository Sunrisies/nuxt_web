// 下载备份 tar 归档：透传 application/x-tar 与 Content-Disposition。
export default defineEventHandler((event) => {
  const id = getRouterParam(event, "id")
  if (!id) throw createError({ statusCode: 400, statusMessage: "缺少备份 ID" })
  return handleV1Proxy(event, `admin/backups/${encodeURIComponent(id)}/download`)
})
