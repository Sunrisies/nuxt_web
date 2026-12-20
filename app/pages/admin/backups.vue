<template>
  <div>
    <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold">备份管理</h1>
        <p class="mt-1 text-sm text-muted">导出数据库与图片归档，必要时执行恢复。恢复会覆盖现有数据，务必谨慎。</p>
      </div>
      <UButton color="primary" icon="i-heroicons-plus" :loading="creating" @click="showCreateModal = true">创建备份</UButton>
    </div>

    <UAlert class="mb-4" color="warning" title="恢复备份会覆盖当前数据库内容；图片只补齐缺失文件，不会覆盖已有图片。执行前请确保已创建当前状态的备份。" />

    <UAlert v-if="listError" class="mb-4" color="error" :title="listError">
      <template #actions><UButton variant="outline" @click="fetchBackups">重试</UButton></template>
    </UAlert>

    <UCard>
      <p class="mb-3 text-sm text-gray-500">共 {{ pagination.total }} 个备份</p>
      <UTable :data="backups" :columns="columns" :loading="loading" empty="暂无备份">
        <template #id-cell="{ row }"><span class="text-sm text-gray-500">{{ row.original.id }}</span></template>
        <template #filename-cell="{ row }"><span class="font-medium">{{ row.original.filename }}</span></template>
        <template #size-cell="{ row }"><span class="text-sm">{{ formatSize(row.original.size) }}</span></template>
        <template #note-cell="{ row }"><span class="text-sm text-muted">{{ row.original.note || '—' }}</span></template>
        <template #created_by-cell="{ row }"><span class="text-sm text-muted">{{ row.original.created_by ?? '—' }}</span></template>
        <template #created_at-cell="{ row }"><span class="text-sm text-gray-500">{{ formatDate(row.original.created_at) }}</span></template>
        <template #actions-cell="{ row }">
          <div class="flex gap-1">
            <UButton size="sm" variant="ghost" icon="i-heroicons-arrow-down-tray" :loading="downloadingId === row.original.id" @click="downloadBackup(row.original)">下载</UButton>
            <UButton size="sm" variant="ghost" color="error" icon="i-heroicons-arrow-path" :disabled="restoringId !== null || deletingId !== null" @click="openRestoreModal(row.original)">恢复</UButton>
            <UButton size="sm" variant="ghost" color="error" icon="i-heroicons-trash" :loading="deletingId === row.original.id" :disabled="restoringId !== null || deletingId !== null" @click="openDeleteModal(row.original)">删除</UButton>
          </div>
        </template>
      </UTable>
      <div v-if="pagination.total > 0" class="mt-4 flex justify-center">
        <UPagination :page="page" :items-per-page="pagination.limit" :total="pagination.total" @update:page="onPageChange" />
      </div>
    </UCard>

    <!-- 创建备份 -->
    <UModal v-model:open="showCreateModal" title="创建备份">
      <template #body>
        <UFormField label="备注（可选）">
          <UInput v-model="newNote" aria-label="备份备注" placeholder="例如：发布前备份" :maxlength="200" class="w-full" />
        </UFormField>
      </template>
      <template #footer>
        <div class="flex justify-end gap-2">
          <UButton variant="outline" :disabled="creating" @click="showCreateModal = false">取消</UButton>
          <UButton color="primary" :loading="creating" @click="createBackup">创建</UButton>
        </div>
      </template>
    </UModal>

    <!-- 恢复确认：必须输入 RESTORE -->
    <UModal v-model:open="showRestoreModal" title="恢复备份（高危操作）">
      <template #body>
        <div class="space-y-3 text-sm">
          <p class="font-medium text-red-500">此操作会覆盖当前数据库内容，已发布文章、分类、标签等将被备份中的数据替换，且不可撤销。</p>
          <p>备份：{{ restoringBackup?.filename }}（{{ restoringBackup ? formatDate(restoringBackup.created_at) : '' }}）</p>
          <UFormField label="恢复前自动创建当前状态备份" hint="默认开启，强烈建议保持开启">
            <USwitch v-model="preBackup" />
          </UFormField>
          <UFormField label="请输入确认口令 RESTORE 以继续" required>
            <UInput v-model="confirmPhrase" aria-label="恢复确认口令" placeholder="RESTORE" class="w-full" />
          </UFormField>
        </div>
      </template>
      <template #footer>
        <div class="flex justify-end gap-2">
          <UButton variant="outline" :disabled="restoringId !== null" @click="showRestoreModal = false">取消</UButton>
          <UButton color="error" icon="i-heroicons-arrow-path" :disabled="confirmPhrase !== 'RESTORE' || restoringId !== null" :loading="restoringId !== null" @click="restoreBackup">确认恢复并覆盖</UButton>
        </div>
      </template>
    </UModal>

    <!-- 删除备份二次确认 -->
    <UModal v-model:open="showDeleteModal" title="删除备份（不可恢复）">
      <template #body>
        <div class="space-y-2 text-sm">
          <p class="font-medium text-red-500">确定删除备份「{{ deletingBackup?.filename }}」吗？备份记录与归档文件都会被删除，此操作不可恢复。</p>
          <p class="text-muted">删除后该备份将无法再下载或用于恢复，请确认已不需要这份备份。</p>
        </div>
      </template>
      <template #footer>
        <div class="flex justify-end gap-2">
          <UButton variant="outline" :disabled="deletingId !== null" @click="showDeleteModal = false">取消</UButton>
          <UButton color="error" icon="i-heroicons-trash" :loading="deletingId !== null" @click="deleteBackup">确认删除备份</UButton>
        </div>
      </template>
    </UModal>

    <!-- 恢复结果 -->
    <UModal v-model:open="showRestoreResult" title="恢复完成">
      <template #body>
        <div v-if="restoreResult" class="space-y-2 text-sm">
          <p>备份 #{{ restoreResult.backup_id }} 已恢复。</p>
          <p>恢复数据表：{{ restoreResult.restored_tables }} · 补齐图片：{{ restoreResult.restored_files }}</p>
          <p v-if="restoreResult.pre_backup_id">恢复前快照：#{{ restoreResult.pre_backup_id }}</p>
        </div>
      </template>
    </UModal>
  </div>
</template>

<script setup lang="ts">
import type { Backup, RestoreBackupResult } from "~/types/ops"
import { http } from "~/composables/http"
import { formatChineseDateTime } from "~/utils/data"

definePageMeta({ layout: "admin", middleware: "admin-auth" })

const route = useRoute()
const router = useRouter()
const toast = useToast()
const backups = ref<Backup[]>([])
const page = ref(Number(route.query.page) || 1)
const pagination = ref({ total: 0, limit: 10 })
const loading = ref(false)
const listError = ref("")
let version = 0

const columns = [
  { id: "id", key: "id", accessorKey: "id", header: "序号" },
  { id: "filename", key: "filename", accessorKey: "filename", header: "文件名" },
  { id: "size", key: "size", accessorKey: "size", header: "大小" },
  { id: "note", key: "note", accessorKey: "note", header: "备注" },
  { id: "created_by", key: "created_by", accessorKey: "created_by", header: "创建人" },
  { id: "created_at", key: "created_at", accessorKey: "created_at", header: "创建时间" },
  { id: "actions", key: "actions", accessorKey: "actions", header: "操作" }
]

const showCreateModal = ref(false)
const creating = ref(false)
const newNote = ref("")
const showRestoreModal = ref(false)
const restoringBackup = ref<Backup | null>(null)
const restoringId = ref<number | null>(null)
const showDeleteModal = ref(false)
const deletingBackup = ref<Backup | null>(null)
const deletingId = ref<number | null>(null)
const confirmPhrase = ref("")
const preBackup = ref(true)
const showRestoreResult = ref(false)
const restoreResult = ref<RestoreBackupResult | null>(null)
const downloadingId = ref<number | null>(null)

function formatDate(value: string) { return value ? formatChineseDateTime(value) : "—" }
function formatSize(size: number) {
  if (!Number.isFinite(size) || size < 0) return "—"
  if (size < 1024) return `${size} B`
  if (size < 1024 ** 2) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / 1024 ** 2).toFixed(2)} MB`
}

async function fetchBackups() {
  const current = ++version
  loading.value = true
  listError.value = ""
  try {
    const res = await http<{ data: Backup[], pagination: { total: number, limit: number } }>({
      url: "/v1/admin/backups",
      query: { page: page.value, limit: 10 }
    })
    if (current !== version) return
    backups.value = res.data || []
    pagination.value = res.pagination
  } catch (e) {
    if (current === version) { backups.value = []; listError.value = requestErrorMessage(e, "获取备份列表失败") }
  } finally {
    if (current === version) loading.value = false
  }
}

async function onPageChange(next: number) {
  page.value = next
  await router.replace({ query: { page: next } })
  await fetchBackups()
}

async function createBackup() {
  if (creating.value) return
  creating.value = true
  try {
    await http<Backup>({ url: "/v1/admin/backups", method: "POST", body: { note: newNote.value.trim() || undefined } })
    toast.add({ title: "备份创建成功", color: "success" })
    showCreateModal.value = false
    newNote.value = ""
    await onPageChange(1)
  } catch (e) {
    toast.add({ title: requestErrorMessage(e, "创建备份失败"), color: "error" })
  } finally {
    creating.value = false
  }
}

async function downloadBackup(backup: Backup) {
  if (downloadingId.value !== null) return
  downloadingId.value = backup.id
  try {
    const response = await $fetch.raw<Blob>(`/api/v1/admin/backups/${backup.id}/download`, {
      method: "GET",
      responseType: "blob"
    })
    const disposition = response.headers.get("content-disposition") || ""
    const match = disposition.match(/filename="?([^";]+)"?/i)
    const filename = match?.[1] || backup.filename
    const url = URL.createObjectURL(response._data)
    const link = document.createElement("a")
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  } catch (e) {
    toast.add({ title: requestErrorMessage(e, "下载备份失败"), color: "error" })
  } finally {
    downloadingId.value = null
  }
}

function openRestoreModal(backup: Backup) {
  restoringBackup.value = backup
  confirmPhrase.value = ""
  preBackup.value = true
  showRestoreModal.value = true
}

function openDeleteModal(backup: Backup) {
  deletingBackup.value = backup
  showDeleteModal.value = true
}

async function deleteBackup() {
  if (!deletingBackup.value || deletingId.value !== null) return
  deletingId.value = deletingBackup.value.id
  try {
    await http({ url: `/v1/admin/backups/${deletingBackup.value.id}`, method: "DELETE" })
    toast.add({ title: "备份已删除", color: "success" })
    showDeleteModal.value = false
    deletingBackup.value = null
    await fetchBackups()
  } catch (e) {
    toast.add({ title: requestErrorMessage(e, "删除备份失败，请重试"), color: "error" })
  } finally {
    deletingId.value = null
  }
}

async function restoreBackup() {
  if (!restoringBackup.value || confirmPhrase.value !== "RESTORE" || restoringId.value !== null) return
  restoringId.value = restoringBackup.value.id
  try {
    restoreResult.value = await http<RestoreBackupResult>({
      url: `/v1/admin/backups/${restoringBackup.value.id}/restore`,
      method: "POST",
      body: { confirm: true, confirmation_phrase: "RESTORE", pre_backup: preBackup.value }
    })
    showRestoreModal.value = false
    showRestoreResult.value = true
    await fetchBackups()
  } catch (e) {
    toast.add({ title: requestErrorMessage(e, "恢复失败，请重试"), color: "error" })
  } finally {
    restoringId.value = null
  }
}

watch(() => route.query.page, () => {
  const next = Math.max(1, Number(route.query.page) || 1)
  if (next !== page.value) { page.value = next; void fetchBackups() }
})

onMounted(fetchBackups)
</script>
