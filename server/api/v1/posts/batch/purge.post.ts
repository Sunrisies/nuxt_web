// 批量彻底删除回收站文章，请求体 { uuids: string[] }。
export default defineEventHandler((event) => handleV1Proxy(event, "posts/batch/purge"))
