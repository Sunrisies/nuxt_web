import type { H3Event } from "h3"

/**
 * /api/v1/** 的统一转发逻辑。专用 BFF 路由与 catch-all 共用这一份实现，
 * 保证跨域防护、access_token cookie 透传、请求 IP、缓存失效和二进制下载一致。
 */
export async function handleV1Proxy(event: H3Event, path: string) {
  const origin = getHeader(event, "origin")
  if (!["GET", "HEAD", "OPTIONS"].includes(event.method) && origin) {
    // TLS 由生产反代终结；比较 hostname，避免 http/https 误判，同时拒绝跨站写操作。
    const originHost = (() => { try { return new URL(origin).hostname } catch { return "" } })()
    if (!originHost || originHost !== getRequestURL(event).hostname) {
      throw createError({ statusCode: 403, statusMessage: "Cross-origin mutation denied" })
    }
  }
  const query = getRequestURL(event).search
  const isBackupDownload = /^admin\/backups\/[^/]+\/download$/.test(path)
  const timeout = ["images/upload", "upload"].includes(path) ? 60000
    : event.method === "DELETE" && /^(images|uploads)\//.test(path) ? 30000
      : isBackupDownload ? 60000
        : Number(useRuntimeConfig(event).apiTimeout)
  return proxyRequest(event, `${backendBase(event)}/v1/${path}${query}`, {
    fetch: backendFetch(event),
    // 使用连接对端 IP 替换浏览器可能伪造的转发头；Rust 后端仅信任可信代理。
    headers: { "x-forwarded-for": getRequestIP(event) || "unknown" },
    fetchOptions: { signal: AbortSignal.timeout(timeout) },
    onResponse: async (_event, response) => {
      if (isBackupDownload) {
        // tar 二进制下载：兜底透传 Content-Type / Content-Disposition。
        const contentType = response.headers.get("content-type")
        if (contentType) setHeader(event, "content-type", contentType)
        const disposition = response.headers.get("content-disposition")
        if (disposition) setHeader(event, "content-disposition", disposition)
        return
      }
      if (response.ok && !["GET", "HEAD", "OPTIONS"].includes(event.method) && /^(posts|tags|categories|links)(\/|$)/.test(path) && !/^posts\/[^/]+\/view$/.test(path)) {
        const result = await response.clone().json().catch(() => null)
        if (result?.code === 200) await invalidatePublicContent()
      }
    }
  })
}
