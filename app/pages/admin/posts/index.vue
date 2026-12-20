<template>
  <div>
    <div class="mb-6 flex items-center justify-between">
      <h1 class="text-2xl font-bold">文章管理</h1>
      <UButton class="ml-auto mr-2" variant="outline" icon="i-heroicons-trash" @click="toggleTrash">{{ inTrash ? "返回文章列表" : "回收站" }}</UButton>
      <UButton color="primary" icon="i-heroicons-plus" @click="openCreate">
        新建文章
      </UButton>
    </div>

    <form class="mb-4 flex flex-wrap items-end gap-3" @submit.prevent="applyFilters">
      <UFormField label="标题搜索"><UInput v-model="filters.search" aria-label="搜索文章标题" placeholder="输入标题关键词" :maxlength="100" class="w-full sm:w-64" /></UFormField>
      <UFormField label="分类"><USelect v-model="filters.category" aria-label="筛选文章分类" :items="[{ label: '全部分类', value: 0 }, ...categoryOptions]" class="w-40" /></UFormField>
      <UFormField label="标签"><USelect v-model="filters.tag" aria-label="筛选文章标签" :items="[{ label: '全部标签', value: 0 }, ...tagOptions]" class="w-40" /></UFormField>
      <UFormField label="状态"><USelect v-model="filters.status" aria-label="筛选文章状态" :items="[{ label: '全部状态', value: -1 }, ...statusOptions]" class="w-36" /></UFormField>
      <UButton type="submit" :loading="loading">筛选</UButton>
      <UButton variant="outline" @click="resetFilters">重置筛选</UButton>
    </form>
    <UAlert v-if="listError" class="mb-4" color="error" :title="listError">
      <template #actions><UButton variant="outline" @click="fetchPosts">重试</UButton></template>
    </UAlert>
    <UAlert v-if="inTrash" class="mb-4" title="仅显示你移入回收站的文章。恢复后为草稿，需要手动发布。" />

    <!-- 待发布（定时发布）区块：publish_time 升序，点击标题直达编辑器 -->
    <UCard v-if="!inTrash" class="mb-4">
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <h2 class="font-semibold">待发布</h2>
            <UBadge color="warning" variant="subtle" size="sm">{{ scheduledPagination.total }}</UBadge>
          </div>
          <UButton size="sm" variant="ghost" :loading="scheduledLoading" @click="fetchScheduled">刷新</UButton>
        </div>
      </template>
      <p v-if="scheduledError" class="text-sm text-red-500">{{ scheduledError }}</p>
      <p v-else-if="!scheduledPosts.length" class="text-sm text-muted">暂无待发布的定时文章</p>
      <div v-else class="divide-y">
        <div v-for="item in scheduledPosts" :key="item.uuid" class="flex flex-wrap items-center gap-2 py-2">
          <UBadge color="warning" variant="subtle" size="sm">待发布</UBadge>
          <button class="min-w-0 flex-1 truncate text-left font-medium hover:underline" @click="openEdit(item)">{{ item.title }}</button>
          <span class="text-sm text-muted">{{ formatDate(item.publish_time) }}</span>
          <UButton size="sm" variant="ghost" icon="i-heroicons-pencil-square" @click="openEdit(item)">编辑</UButton>
        </div>
      </div>
      <div v-if="scheduledPagination.total > scheduledPagination.limit" class="mt-3 flex justify-center">
        <UPagination :page="scheduledPage" :items-per-page="scheduledPagination.limit" :total="scheduledPagination.total" @update:page="onScheduledPageChange" />
      </div>
    </UCard>

    <!-- 回收站批量操作栏 -->
    <div v-if="inTrash" class="mb-4 flex flex-wrap items-center gap-3 rounded-lg border p-3 dark:border-zinc-800">
      <UCheckbox v-model="allSelected" label="全选" @update:model-value="toggleSelectAll" />
      <UButton size="sm" variant="outline" :disabled="!selectedUuids.length || batching" @click="invertSelection">反选</UButton>
      <span class="text-sm text-muted">已选 {{ selectedUuids.length }} 篇</span>
      <UButton size="sm" color="primary" icon="i-heroicons-arrow-uturn-left" :disabled="!selectedUuids.length || batching" :loading="batching === 'restore'" @click="openBatchModal('restore')">批量恢复</UButton>
      <UButton size="sm" color="error" icon="i-heroicons-trash" :disabled="!selectedUuids.length || batching" :loading="batching === 'purge'" @click="openBatchModal('purge')">批量彻底删除</UButton>
    </div>

    <UCard>
      <p class="mb-3 text-sm text-gray-500">共 {{ pagination.total }} 篇文章</p>
      <UTable
        :data="posts"
        :columns="columns"
        :loading="loading"
        empty="暂无文章"
      >
        <template #index-cell="{ row }">
          <div class="flex items-center gap-2">
            <UCheckbox v-if="inTrash" :model-value="selectedUuids.includes(row.original.uuid)" @update:model-value="toggleSelect(row.original.uuid)" />
            <span class="text-sm text-gray-500">{{ (page - 1) * pagination.limit + row.index + 1 }}</span>
          </div>
        </template>
        <template #title-cell="{ row }">
          <div class="max-w-xs truncate font-medium">
            {{ row.original.title }}
          </div>
        </template>
        <template #status-cell="{ row }">
          <div class="flex gap-1 flex-wrap">
            <UBadge v-if="inTrash" label="回收站" color="error" variant="subtle" size="sm" />
            <UBadge v-else-if="isScheduled(row.original)" label="待发布" color="warning" variant="subtle" size="sm" />
            <UBadge v-else-if="!row.original.is_publish && !row.original.is_hide" label="草稿" color="neutral" variant="subtle" size="sm" />
            <UBadge
              v-if="row.original.featured"
              label="推荐"
              color="warning"
              variant="subtle"
              size="sm"
            />
            <UBadge
              v-if="row.original.is_publish"
              label="已发布"
              color="success"
              variant="subtle"
              size="sm"
            />
            <UBadge
              v-if="row.original.is_top"
              label="置顶"
              color="warning"
              variant="subtle"
              size="sm"
            />
            <UBadge
              v-if="row.original.is_hide"
              label="已下线"
              color="neutral"
              variant="subtle"
              size="sm"
            />
          </div>
        </template>
        <template #category-cell="{ row }"><span>{{ row.original.category?.name || '未分类' }}</span></template>
        <template #tags-cell="{ row }"><span>{{ row.original.tags?.map(tag => tag.name).join('、') || '—' }}</span></template>
        <template #views-cell="{ row }">
          <span class="text-sm">{{ row.original.views || 0 }}</span>
        </template>
        <template #csdn_views-cell="{ row }">
          <span class="text-sm">{{ row.original.csdn_views || 0 }}</span>
        </template>
        <template #publish_time-cell="{ row }">
          <span class="text-sm text-gray-500">{{
            formatDate(row.original.publish_time)
          }}</span>
        </template>
        <template #actions-cell="{ row }">
          <div v-if="inTrash" class="flex gap-1">
            <UButton size="sm" variant="ghost" :disabled="deleting" @click="restorePost(row.original)">恢复为草稿</UButton>
            <UButton size="sm" variant="ghost" color="error" :disabled="deleting" @click="confirmDelete(row.original)">彻底删除</UButton>
          </div>
          <div v-else class="flex gap-1">
            <UButton
              v-if="row.original.is_publish"
              :to="`/article/${row.original.uuid}`"
              aria-label="查看文章"
              color="neutral"
              variant="ghost"
              size="sm"
              icon="i-heroicons-eye"
              target="_blank"
            >查看</UButton>
            <UButton
              v-if="!row.original.is_publish && !row.original.is_hide"
              color="success"
              variant="ghost"
              size="sm"
              icon="i-heroicons-cloud-arrow-up"
              aria-label="发布文章"
              :loading="publishingId === row.original.uuid"
              @click="handlePublish(row.original)"
            >发布</UButton>
            <UButton
              color="neutral"
              variant="ghost"
              size="sm"
              icon="i-heroicons-pencil-square"
              aria-label="编辑文章"
              @click="openEdit(row.original)"
            >编辑</UButton>
            <UButton
              color="error"
              variant="ghost"
              size="sm"
              icon="i-heroicons-trash"
              aria-label="移入回收站"
              @click="confirmDelete(row.original)"
            >移入回收站</UButton>
          </div>
        </template>
      </UTable>

      <div v-if="pagination.total > 0" class="mt-4 flex justify-center">
        <UPagination
          :page="page"
          :items-per-page="pagination.limit"
          :total="pagination.total"
          @update:page="onPageChange"
        />
      </div>
    </UCard>

    <!-- 批量操作二次确认 -->
    <UModal v-model:open="showBatchModal" :title="batchMode === 'purge' ? '批量彻底删除' : '批量恢复'">
      <template #body>
        <p v-if="batchMode === 'purge'" class="text-sm">确定彻底删除选中的 {{ selectedUuids.length }} 篇文章吗？此操作不可撤销。</p>
        <p v-else class="text-sm">确定恢复选中的 {{ selectedUuids.length }} 篇文章为草稿吗？</p>
      </template>
      <template #footer>
        <div class="flex justify-end gap-2">
          <UButton variant="outline" @click="showBatchModal = false">取消</UButton>
          <UButton :color="batchMode === 'purge' ? 'error' : 'primary'" :loading="!!batching" @click="handleBatch">{{ batchMode === 'purge' ? '确认彻底删除' : '确认恢复' }}</UButton>
        </div>
      </template>
    </UModal>

    <!-- 批量操作结果 -->
    <UModal v-model:open="showBatchResult" title="批量操作结果">
      <template #body>
        <div v-if="batchResult" class="space-y-3 text-sm">
          <div class="flex flex-wrap gap-2">
            <UBadge color="success" variant="subtle">成功 {{ batchResult.succeeded.length }}</UBadge>
            <UBadge color="error" variant="subtle">失败 {{ batchResult.failed.length }}</UBadge>
            <UBadge color="warning" variant="subtle">重复 {{ batchResult.duplicates.length }}</UBadge>
          </div>
          <div v-if="batchResult.failed.length">
            <p class="text-muted">失败的文章：</p>
            <p class="break-all">{{ batchResult.failed.join('、') }}</p>
          </div>
          <div v-if="batchResult.duplicates.length">
            <p class="text-muted">重复 UUID：</p>
            <p class="break-all">{{ batchResult.duplicates.join('、') }}</p>
          </div>
        </div>
      </template>
    </UModal>

    <!-- 删除确认 -->
    <UModal v-model:open="showDeleteModal" :title="purging ? '彻底删除' : '移入回收站'">
      <template #body>
        <p v-if="purging">确定要彻底删除「{{ deletingPost?.title }}」吗？此操作不可撤销。</p>
        <p v-else>将「{{ deletingPost?.title }}」移入回收站？文章将不再公开，可恢复为草稿。</p>
      </template>
      <template #footer>
        <div class="flex justify-end gap-2">
          <UButton variant="outline" @click="showDeleteModal = false"
            >取消</UButton
          >
          <UButton color="error" :loading="deleting" @click="handleDelete"
            >{{ purging ? "彻底删除" : "移入回收站" }}</UButton
          >
        </div>
      </template>
    </UModal>
  </div>
</template>

<script setup lang="ts">
import type { AdminPost, AdminNamedItem } from "~/types/admin"
import type { ScheduledPost, BatchPostResult } from "~/types/ops"
import { http } from "~/composables/http"
import { formatChineseDateTime } from "~/utils/data"

definePageMeta({
  layout: "admin",
  middleware: "admin-auth"
})

// ─── 数据 ───────────────────────────────────────────────
const route = useRoute()
const router = useRouter()
const posts = ref<AdminPost[]>([])
const page = ref(Number(route.query.page) || 1)
const pagination = ref({ total: 0, limit: 10 })
const filters = reactive({ search: String(route.query.search || ""), category: Number(route.query.category) || 0, tag: Number(route.query.tag) || 0, status: route.query.status === undefined ? -1 : Number(route.query.status) })
const appliedFilters = ref({ ...filters })
const listError = ref("")
let listVersion = 0
const loading = ref(true)
const toast = useToast()

const columns = [
  { id: "index", key: "index", accessorKey: "index", header: "序号" },
  { id: "title", key: "title", accessorKey: "title", header: "标题" },
  { id: "status", key: "status", accessorKey: "status", header: "状态" },
  { id: "category", accessorKey: "category", header: "分类" },
  { id: "tags", accessorKey: "tags", header: "标签" },
  { id: "views", key: "views", accessorKey: "views", header: "本站观看" },
  { id: "csdn_views", key: "csdn_views", accessorKey: "csdn_views", header: "CSDN观看" },
  {
    id: "publish_time",
    key: "publish_time",
    accessorKey: "publish_time",
    header: "发布时间"
  },
  { id: "actions", key: "actions", accessorKey: "actions", header: "操作" }
]

// ─── 分类 / 标签 选项 ────────────────────────────────────
const categories = ref<AdminNamedItem[]>([])
const tags = ref<AdminNamedItem[]>([])

const categoryOptions = computed(() =>
  categories.value.map((c) => ({ label: c.name, value: c.id }))
)
const tagOptions = computed(() =>
  tags.value.map((t) => ({ label: t.name, value: t.id }))
)

const statusOptions = [
  { label: "草稿", value: 0 },
  { label: "已发布", value: 1 },
  { label: "已下线", value: 2 },
  { label: "回收站", value: 3 }
]

// ─── 弹窗状态 ────────────────────────────────────────────
const inTrash = computed(() => appliedFilters.value.status === 3)
const purging = ref(false)
async function toggleTrash() {
  filters.status = inTrash.value ? -1 : 3
  await applyFilters()
}

async function restorePost(post: AdminPost) {
  deleting.value = true
  try {
    await http({ url: `/v1/posts/${encodeURIComponent(post.uuid)}/restore`, method: "POST" })
    toast.add({ title: "已恢复为草稿", color: "success" })
    await fetchPosts()
  } catch (e) {
    toast.add({ title: requestErrorMessage(e, "恢复失败，请重试"), color: "error" })
  } finally {
    deleting.value = false
  }
}

// ─── 待发布（定时发布） ──────────────────────────────────
const scheduledPosts = ref<ScheduledPost[]>([])
const scheduledPage = ref(1)
const scheduledPagination = ref({ total: 0, limit: 10 })
const scheduledLoading = ref(false)
const scheduledError = ref("")

function isScheduled(post: AdminPost) {
  if (post.is_publish || post.is_hide) return false
  const time = post.publish_time ? new Date(post.publish_time).getTime() : 0
  return Number.isFinite(time) && time > Date.now()
}

async function fetchScheduled() {
  scheduledLoading.value = true
  scheduledError.value = ""
  try {
    const res = await http<{ data: ScheduledPost[], pagination: { total: number, limit: number } }>({
      url: "/v1/admin/posts/scheduled",
      query: { page: scheduledPage.value, limit: 10 }
    })
    scheduledPosts.value = res.data || []
    scheduledPagination.value = res.pagination
  } catch (e) {
    scheduledPosts.value = []
    scheduledError.value = requestErrorMessage(e, "获取待发布列表失败")
  } finally {
    scheduledLoading.value = false
  }
}

async function onScheduledPageChange(page: number) {
  scheduledPage.value = page
  await fetchScheduled()
}

// ─── 回收站批量 ─────────────────────────────────────────
const selectedUuids = ref<string[]>([])
const allSelected = ref(false)
const batching = ref<"restore" | "purge" | null>(null)
const showBatchModal = ref(false)
const showBatchResult = ref(false)
const batchMode = ref<"restore" | "purge">("restore")
const batchResult = ref<BatchPostResult | null>(null)

function toggleSelect(uuid: string) {
  selectedUuids.value = selectedUuids.value.includes(uuid)
    ? selectedUuids.value.filter(value => value !== uuid)
    : [...selectedUuids.value, uuid]
  allSelected.value = posts.value.length > 0 && selectedUuids.value.length === posts.value.length
}

function toggleSelectAll(value: boolean) {
  selectedUuids.value = value ? posts.value.map(post => post.uuid) : []
}

function invertSelection() {
  selectedUuids.value = posts.value.map(post => post.uuid).filter(uuid => !selectedUuids.value.includes(uuid))
  allSelected.value = posts.value.length > 0 && selectedUuids.value.length === posts.value.length
}

function openBatchModal(mode: "restore" | "purge") {
  if (!selectedUuids.value.length || batching.value) return
  batchMode.value = mode
  showBatchModal.value = true
}

async function handleBatch() {
  if (!selectedUuids.value.length || !batchMode.value || batching.value) return
  batching.value = batchMode.value
  try {
    batchResult.value = await http<BatchPostResult>({
      url: `/v1/posts/batch/${batchMode.value}`,
      method: "POST",
      body: { uuids: [...selectedUuids.value] }
    })
    showBatchModal.value = false
    showBatchResult.value = true
    selectedUuids.value = []
    allSelected.value = false
    await fetchPosts()
    if (!batchResult.value.failed.length && !batchResult.value.duplicates.length) {
      toast.add({ title: batchMode.value === "purge" ? "批量彻底删除完成" : "批量恢复完成", color: "success" })
    }
  } catch (e) {
    toast.add({ title: requestErrorMessage(e, "批量操作失败，请重试"), color: "error" })
  } finally {
    batching.value = null
  }
}

const showDeleteModal = ref(false)
const deletingPost = ref<AdminPost | null>(null)
const deleting = ref(false)
const publishingId = ref<string | null>(null)
// ─── 方法 ────────────────────────────────────────────────
async function fetchPosts() {
  const version = ++listVersion
  loading.value = true
  listError.value = ""
  try {
    const res = await http<{
      data: AdminPost[]
      pagination: { total: number; limit: number }
    }>({
      url: "/v1/posts",
      query: { page: page.value, limit: 10, search: appliedFilters.value.search || undefined, category: appliedFilters.value.category || undefined, tag: appliedFilters.value.tag || undefined, status: appliedFilters.value.status < 0 ? undefined : appliedFilters.value.status }
    })
    if (version !== listVersion) return
    posts.value = res.data || []
    pagination.value = res.pagination
    if (inTrash.value) {
      const available = posts.value.map(post => post.uuid)
      selectedUuids.value = selectedUuids.value.filter(uuid => available.includes(uuid))
      allSelected.value = posts.value.length > 0 && selectedUuids.value.length === posts.value.length
    }
    if (page.value > 1 && !posts.value.length) await onPageChange(Math.max(1, Math.ceil(res.pagination.total / res.pagination.limit)))
  } catch (e) {
    if (version === listVersion) { posts.value = []; listError.value = requestErrorMessage(e, "获取文章列表失败") }
  } finally {
    if (version === listVersion) loading.value = false
  }
}

async function fetchCategories() {
  try {
    categories.value = await allAdminItems<AdminNamedItem>("/v1/categories")
  } catch (error) {
    toast.add({ title: requestErrorMessage(error, "选项加载失败"), color: "error" })
  }
}

async function fetchTags() {
  try {
    tags.value = await allAdminItems<AdminNamedItem>("/v1/tags")
  } catch (error) {
    toast.add({ title: requestErrorMessage(error, "选项加载失败"), color: "error" })
  }
}

function openCreate() { return navigateTo("/admin/posts/new") }
function openEdit(post: Pick<AdminPost, "uuid">) { return navigateTo(`/admin/posts/${encodeURIComponent(post.uuid)}/edit`) }

function confirmDelete(post: AdminPost) {
  purging.value = inTrash.value
  deletingPost.value = post
  showDeleteModal.value = true
}

async function handleDelete() {
  if (!deletingPost.value) return
  deleting.value = true
  try {
    const url = `/v1/posts/${encodeURIComponent(deletingPost.value.uuid)}`
    if (purging.value) await http({ url, method: "DELETE" })
    else await http({ url: `${url}/trash`, method: "POST" })
    toast.add({ title: purging.value ? "已彻底删除" : "已移入回收站", color: "success" })
    showDeleteModal.value = false
    deletingPost.value = null
    await fetchPosts()
  } catch (e) {
    toast.add({ title: requestErrorMessage(e, "删除文章失败，请重试"), color: "error" })
  } finally {
    deleting.value = false
  }
}

async function handlePublish(post: AdminPost) {
  publishingId.value = post.uuid
  try {
    await http({
      url: `/v1/posts/${post.uuid}`,
      method: "PUT",
      body: { status: 1 }
    })
    toast.add({ title: "文章发布成功", color: "success" })
    await fetchPosts()
  } catch (e) {
    toast.add({ title: requestErrorMessage(e, "发布文章失败，请重试"), color: "error" })
  } finally {
    publishingId.value = null
  }
}

function formatDate(date: string) {
  return date ? formatChineseDateTime(date) : "—"
}

async function onPageChange(newPage: number) {
  page.value = newPage
  const active = appliedFilters.value
  await router.replace({ query: { page: newPage, ...(active.search ? { search: active.search } : {}), ...(active.category ? { category: active.category } : {}), ...(active.tag ? { tag: active.tag } : {}), ...(active.status >= 0 ? { status: active.status } : {}) } })
  await fetchPosts()
}
async function applyFilters() { posts.value = []; appliedFilters.value = { ...filters, search: filters.search.trim() }; await onPageChange(1) }
async function resetFilters() { Object.assign(filters, { search: "", category: 0, tag: 0, status: -1 }); await applyFilters() }
watch(() => [route.query.page, route.query.search, route.query.category, route.query.tag, route.query.status], () => {
  const nextPage = Math.max(1, Number(route.query.page) || 1)
  const next = { search: String(route.query.search || ""), category: Number(route.query.category) || 0, tag: Number(route.query.tag) || 0, status: route.query.status === undefined ? -1 : Number(route.query.status) }
  if (nextPage !== page.value || JSON.stringify(next) !== JSON.stringify(appliedFilters.value)) {
    posts.value = []; page.value = nextPage; Object.assign(filters, next); appliedFilters.value = next; fetchPosts()
  }
})

onMounted(async () => {
  await Promise.all([fetchPosts(), fetchCategories(), fetchTags(), fetchScheduled()])
  if (typeof route.query.edit === "string") await openEdit({ uuid: route.query.edit })
})
</script>
