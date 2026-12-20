<template>
  <div
    class="w-full bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-800 p-6 mt-4 transition-all duration-300"
  >
    <!-- 自定义标题和统计信息 -->
    <div class="flex justify-between items-center mb-4">
      <div>
        <h3 class="text-lg font-semibold text-gray-800 dark:text-gray-200">
          博客活跃度日历
        </h3>
        <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
          {{ getStatsText }}
        </p>
      </div>
      <div class="flex items-center space-x-2">
        <span class="text-sm text-gray-600 dark:text-gray-300">{{ getCurrentYear }} 年</span>
        <button type="button" aria-label="查看文章统计" :aria-expanded="showStats" class="flex" @click="showStats = !showStats">
          <UIcon name="i-heroicons-information-circle" class="w-5 h-5 text-gray-400" />
        </button>
      </div>
    </div>

    <div class="overflow-x-auto">
      <div class="calendar" :style="{ gridTemplateColumns: `22px repeat(${calendar.weeks}, minmax(10px, 1fr))` }">
        <span v-for="(label, index) in ['日','一','二','三','四','五','六']" :key="label" :style="{ gridColumn: 1, gridRow: index + 2 }">{{ label }}</span>
        <template v-for="(day, index) in calendar.days" :key="day.key">
          <span v-if="day.month && day.column <= calendar.weeks - 1" class="whitespace-nowrap" :style="{ gridRow: 1, gridColumn: day.column + ' / span 3' }">{{ day.month }}月</span>
          <button
            type="button"
            class="rounded-sm bg-gray-100 dark:bg-gray-800 hover:ring-2 focus-visible:ring-2 ring-green-600"
            :style="{ gridRow: day.row, gridColumn: day.column, backgroundColor: day.count ? colorGradient[Math.ceil(day.count / calendar.max * colorGradient.length) - 1] : undefined }"
            :aria-label="day.key + ' 发布了 ' + day.count + ' 篇文章'"
            :tabindex="index === activeIndex ? 0 : -1"
            @mouseenter="hoverIndex = index"
            @mouseleave="hoverIndex = null"
            @focus="activeIndex = index"
            @click="activeIndex = index"
            @keydown="moveFocus($event, index)"
          />
        </template>
      </div>
    </div>
    <p v-if="displayDay" class="mt-2 text-xs text-gray-500 dark:text-gray-400">
      {{ displayDay.key }} · 发布了 {{ displayDay.count }} 篇文章
    </p>

    <!-- 图例 -->
    <div class="flex items-center justify-between mt-4 px-2">
      <div class="flex items-center space-x-2">
        <span class="text-xs text-gray-500 dark:text-gray-400">较少</span>
        <div class="flex space-x-1">
          <div
            v-for="color in colorGradient"
            :key="color"
            class="w-4 h-3 rounded-sm"
            :style="{ backgroundColor: color }"
          />
        </div>
        <span class="text-xs text-gray-500 dark:text-gray-400">较多</span>
      </div>
      <span class="text-xs text-gray-500 dark:text-gray-400"> {{ getTotalArticles }} 篇文章 </span>
    </div>

    <!-- 统计详情卡片 -->
    <Transition name="fade">
      <div
        v-if="showStats"
        class="mt-4 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700"
      >
        <div class="grid grid-cols-2 gap-4">
          <div class="text-center">
            <div class="text-2xl font-bold text-primary">
              {{ getTotalArticles }}
            </div>
            <div class="text-sm text-gray-500 dark:text-gray-400">
              总文章数
            </div>
          </div>
          <div class="text-center">
            <div class="text-2xl font-bold text-green-500">
              {{ getMostProductiveDay.value }}
            </div>
            <div class="text-sm text-gray-500 dark:text-gray-400">
              {{ getMostProductiveDay.date }} 最多
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import type { warehouseType } from "~/types/blog"
import { activityCalendar } from "~/utils/activity-calendar"

const props = defineProps<{ warehouse: warehouseType }>()
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date())
const calendar = computed(() => activityCalendar(props.warehouse, today))
const activeIndex = ref(calendar.value.days.length - 1)
const hoverIndex = ref<number | null>(null)
const displayDay = computed(() => calendar.value.days[hoverIndex.value ?? activeIndex.value])

function moveFocus(event: KeyboardEvent, index: number) {
  const delta: Record<string, number> = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }
  const step = delta[event.key]
  if (!step) return
  event.preventDefault()
  hoverIndex.value = null
  const grid = (event.currentTarget as HTMLElement).parentElement
  grid?.querySelectorAll("button")[index + step]?.focus()
}

// 计算统计数据
const getTotalArticles = computed(() => {
  return props.warehouse.reduce((sum, item) => sum + (item[1] || 0), 0)
})

const getStatsText = computed(() => {
  const total = getTotalArticles.value
  if (total === 0) return "还没有写过文章，开始你的第一篇吧！"
  if (total < 10) return `已经写了 ${total} 篇文章，继续加油！`
  if (total < 50) return `已经写了 ${total} 篇文章，坚持就是胜利！`
  return `累计创作 ${total} 篇文章，真是高产！`
})

const getCurrentYear = today.slice(0, 4)
const showStats = ref(false)
// 更美观的颜色渐变
const colorGradient = [
  "#a5d6a7", // 淡绿色
  "#81c784", // 中等绿色
  "#66bb6a", // 绿色
  "#4caf50", // 鲜绿色
  "#43a047" // 深绿色
]
const getMostProductiveDay = computed(() => {
  if (!props.warehouse || props.warehouse.length === 0) return { date: "暂无", value: 0 }

  const maxItem = props.warehouse.reduce((max, item) => (item[1] > max[1] ? item : max))

  return {
    date: maxItem[0],
    value: maxItem[1]
  }
})
</script>

<style scoped>
.calendar {
  display: grid;
  grid-template-rows: 22px repeat(7, 14px);
  gap: 3px;
  font-size: 12px;
  line-height: 14px;
  color: var(--ui-text-muted);
}

.fade-enter-active,
.fade-leave-active {
  transition: all 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}

</style>
