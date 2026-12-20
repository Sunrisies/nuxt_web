// 恢复备份（管理员），需 confirm=true + 口令 RESTORE，绝不静默覆盖。
export default defineEventHandler((event) => {
  const id = getRouterParam(event, "id")
  if (!id) throw createError({ statusCode: 400, statusMessage: "缺少备份 ID" })
  return handleV1Proxy(event, `admin/backups/${encodeURIComponent(id)}/restore`)
})
