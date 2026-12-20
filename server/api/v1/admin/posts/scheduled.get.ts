// 待发布（定时发布）列表，透传后端分页响应与管理员鉴权。
export default defineEventHandler((event) => handleV1Proxy(event, "admin/posts/scheduled"))
