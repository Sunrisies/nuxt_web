<template>
  <div>
    <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold">操作日志</h1>
        <p class="mt-1 text-sm text-muted">查看管理员与作者的关键操作记录</p>
      </div>
    </div>

    <form class="mb-4 flex flex-wrap items-end gap-3" @submit.prevent="applyFilters">
      <UFormField label="动作"><UInput v-model="filters.action" aria-label="筛选动作" placeholder="如 post.publish" class="w-full sm:w-40" /></UFormField>
      <UFormField label="对象类型"><UInput v-model="filters.target_type" aria-label="筛选对象类型" placeholder="如 post / backup" class="w-full sm:w-40" /></UFormField>
      <UFormField label="起始时间"><UInput v-model="filters.from" type="datetime-local" aria-label="起始时间" class="w-full sm:w-52" /></UFormField>
      <UFormField label="结束时间"><UInput v-model="filters.to" type="datetime-local" aria-label="结束时间" class="w-full sm:w-52" /></UFormField>
      <UButton type="submit" :loading="loading">筛选</UButton>
      <UButton variant="outline" @click="resetFilters">重置</UButton>
    </form>

    <UAlert v-if="listError" class="mb-4" color="error" :title="listError">
      <template #actions><UButton variant="outline" @click="fetchLogs">重试</UButton></template>
    </UAlert>

    <UCard>
      <p class="mb-3 text-sm text-gray-500">共 {{ pagination.total }} 条记录</p>
      <UTable :data="logs" :columns="columns" :loading="loading" empty="暂无操作日志">
        <template #id-cell="{ row }"><span class="text-sm text-gray-500">{{ row.original.id }}</span></template>
        <template #operator-cell="{ row }"><span>{{ row.original.operator_name }} <span class="text-xs text-muted">#{{ row.original.operator_id ?? '—' }}</span></span></template>
        <template #action-cell="{ row }"><UBadge color="primary" variant="subtle" size="sm">{{ row.original.action }}</UBadge></template>
        <template #target-cell="{ row }"><span class="text-sm">{{ row.original.target_type }}<template v-if="row.original.target_id"> · {{ row.original.target_id }}</template></span></template>
        <template #detail-cell="{ row }"><span class="text-xs text-muted">{{ detailText(row.original.detail) }}</span></template>
        <template #ip-cell="{ row }"><span class="text-sm text-muted">{{ row.original.ip || '—' }}</span></template>
        <template #created_at-cell="{ row }"><span class="text-sm text-gray-500">{{ formatDate(row.original.created_at) }}</span></template>
      </UTable>
      <div v-if="pagination.total > 0" class="mt-4 flex justify-center">
        <UPagination :page="page" :items-per-page="pagination.limit" :total="pagination.total" @update:page="onPageChange" />
      </div>
    </UCard>
  </div>
</template>

<script setup lang="ts">
import type { OperationLog } from "~/types/ops"
import { http } from "~/composables/http"
import { formatChineseDateTime } from "~/utils/data"

definePageMeta({ layout: "admin", middleware: "admin-auth" })

const route = useRoute()
const router = useRouter()
const logs = ref<OperationLog[]>([])
const page = ref(Number(route.query.page) || 1)
const pagination = ref({ total: 0, limit: 10 })
const filters = reactive({
  action: String(route.query.action || ""),
  target_type: String(route.query.target_type || ""),
  from: String(route.query.from || ""),
  to: String(route.query.to || "")
})
const applied = ref({ ...filters })
const loading = ref(false)
const listError = ref("")
let version = 0

const columns = [
  { id: "id", key: "id", accessorKey: "id", header: "序号" },
  { id: "operator", key: "operator", accessorKey: "operator_name", header: "操作人" },
  { id: "action", key: "action", accessorKey: "action", header: "动作" },
  { id: "target", key: "target", accessorKey: "target_type", header: "对象" },
  { id: "detail", key: "detail", accessorKey: "detail", header: "详情" },
  { id: "ip", key: "ip", accessorKey: "ip", header: "IP" },
  { id: "created_at", key: "created_at", accessorKey: "created_at", header: "时间" }
]

function toRfc3339(value: string, endOfDay = false) {
  if (!value) return undefined
  // datetime-local 是本地时间；后端按 RFC3339 解析为 UTC，这里按 +08:00 处理北京时间。
  const date = new Date(`${value}${endOfDay ? ":59" : ""}+08:00`)
  return Number.isFinite(date.getTime()) ? date.toISOString() : undefined
}

function detailText(detail: Record<string, unknown> | null) {
  if (!detail) return "—"
  const text = JSON.stringify(detail)
  return text.length > 80 ? `${text.slice(0, 80)}…` : text
}

async function fetchLogs() {
  const current = ++version
  loading.value = true
  listError.value = ""
  try {
    const res = await http<{ data: OperationLog[], pagination: { total: number, limit: number } }>({
      url: "/v1/admin/operation-logs",
      query: {
        page: page.value,
        limit: 10,
        action: applied.value.action || undefined,
        target_type: applied.value.target_type || undefined,
        from: toRfc3339(applied.value.from),
        to: toRfc3339(applied.value.to, true)
      }
    })
    if (current !== version) return
    logs.value = res.data || []
    pagination.value = res.pagination
  } catch (e) {
    if (current === version) { logs.value = []; listError.value = requestErrorMessage(e, "获取操作日志失败") }
  } finally {
    if (current === version) loading.value = false
  }
}

async function onPageChange(next: number) {
  page.value = next
  await router.replace({ query: { page: next, ...(applied.value.action ? { action: applied.value.action } : {}), ...(applied.value.target_type ? { target_type: applied.value.target_type } : {}), ...(applied.value.from ? { from: applied.value.from } : {}), ...(applied.value.to ? { to: applied.value.to } : {}) } })
  await fetchLogs()
}

function applyFilters() { applied.value = { ...filters }; void onPageChange(1) }
function resetFilters() { Object.assign(filters, { action: "", target_type: "", from: "", to: "" }); applyFilters() }

function formatDate(value: string) { return value ? formatChineseDateTime(value) : "—" }

watch(() => [route.query.page, route.query.action, route.query.target_type, route.query.from, route.query.to], () => {
  const next = {
    action: String(route.query.action || ""),
    target_type: String(route.query.target_type || ""),
    from: String(route.query.from || ""),
    to: String(route.query.to || "")
  }
  const nextPage = Math.max(1, Number(route.query.page) || 1)
  if (nextPage !== page.value || JSON.stringify(next) !== JSON.stringify(applied.value)) {
    page.value = nextPage
    Object.assign(filters, next)
    applied.value = next
    void fetchLogs()
  }
})

onMounted(fetchLogs)
</script>
