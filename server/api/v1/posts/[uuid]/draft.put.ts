// 云端自动保存（乐观锁），版本冲突 409 由后端返回最新草稿。
export default defineEventHandler((event) => {
  const uuid = getRouterParam(event, "uuid")
  if (!uuid) throw createError({ statusCode: 400, statusMessage: "缺少文章 UUID" })
  return handleV1Proxy(event, `posts/${encodeURIComponent(uuid)}/draft`)
})
