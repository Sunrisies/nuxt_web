export default defineEventHandler((event) => handleV1Proxy(event, getRouterParam(event, "path") || ""))
