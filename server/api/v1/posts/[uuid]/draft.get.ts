// 读取云端草稿，updated_at 作为乐观锁版本号。
export default defineEventHandler((event) => {
  const uuid = getRouterParam(event, "uuid")
  if (!uuid) throw createError({ statusCode: 400, statusMessage: "缺少文章 UUID" })
  return handleV1Proxy(event, `posts/${encodeURIComponent(uuid)}/draft`)
})
