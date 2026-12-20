export interface ArticleDraft {
  title: string
  summary: string
  markdowncontent: string
  category_id: number | null
  tag_ids: number[]
  cover_image: string
}

/**
 * GET draft 的 updated_at 现在就是无损 RFC3339 北京时间（含 +08:00 与微秒），
 * 可直接原样作为 PUT draft 的 version 回传。不要截断到秒、不要格式化或换算时区，
 * 否则乐观锁的微秒级精确比较会失败。
 */
export function draftVersionFromUpdatedAt(value: string): string {
  return value || ""
}

export function isArticleImageUrl(value: string): boolean {
  if (!value || /[\s<>]/.test(value)) return false
  if (value.startsWith("/")) return !value.startsWith("//") && !value.includes("\\")
  try { return ["http:", "https:"].includes(new URL(value).protocol) } catch { return false }
}

export function articleDraftError(draft: ArticleDraft): string {
  if (!draft.title.trim()) return "请填写文章标题"
  if (draft.title.trim().length > 255) return "文章标题不能超过 255 个字符"
  if (!draft.markdowncontent.trim()) return "请填写文章正文"
  if (!Number.isInteger(draft.category_id) || Number(draft.category_id) <= 0) return "请选择文章分类，没有分类时可先新建"
  if (!draft.tag_ids.length || draft.tag_ids.some(id => !Number.isInteger(id) || id <= 0)) return "请至少选择一个标签，没有标签时可先新建"
  if (draft.summary.length > 500) return "文章摘要不能超过 500 个字符"
  if (draft.cover_image && !isArticleImageUrl(draft.cover_image)) return "请填写有效的封面图片地址，或直接上传图片"
  return ""
}

export function insertArticleImage(source: string, start: number, end: number, url: string, description: string) {
  if (!isArticleImageUrl(url)) throw new Error("图片地址无效")
  const from = Math.max(0, Math.min(source.length, start))
  const to = Math.max(from, Math.min(source.length, end))
  const alt = description.replace(/[[\]\\\r\n]/g, " ").trim() || "图片"
  const escaped = url.replace(/[()\\]/g, character => encodeURIComponent(character).replace(/[()]/g, c => `%${c.charCodeAt(0).toString(16)}`))
  const image = `${from && source[from - 1] !== "\n" ? "\n\n" : ""}![${alt}](${escaped})\n\n`
  return { value: source.slice(0, from) + image + source.slice(to), cursor: from + image.length }
}

export function validUploadImage(file: Pick<File, "type" | "size">): boolean {
  return ["image/png", "image/jpeg", "image/webp"].includes(file.type)
    && file.size > 0 && file.size <= 10 * 1024 * 1024
}

export function imageStorageSummary(original: number, image: { url: string, size?: number }): string | undefined {
  const size = image.size
  if (!size || size < 0 || !Number.isFinite(size)) return
  const format = /\.webp(?:$|[?#])/i.test(image.url) ? "WebP" : "图片"
  const saved = Math.floor((1 - size / original) * 100)
  const label = size < 1024 ? `${size} B` : size < 1024 ** 2
    ? `${(size / 1024).toFixed(1)} KB` : `${(size / 1024 ** 2).toFixed(2)} MB`
  return `${format} · ${label}${saved > 0 ? ' · 节省 ' + saved + '%' : ''}`
}
