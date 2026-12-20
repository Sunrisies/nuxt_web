<script setup lang="ts">
const colorMode = useColorMode()
const isInitialized = ref(false)

// 确保在客户端初始化完成后再显示正确状态
onMounted(() => {
  isInitialized.value = true
})

// 切换主题处理函数
const handleThemeChange = async (event: MouseEvent) => {
  const x = event.clientX
  const y = event.clientY
  const transitionRadius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
  const isDarkToLight = colorMode.value === "dark"

  if (document.startViewTransition) {
    const transition = document.startViewTransition(() => {
      colorMode.preference = isDarkToLight ? "light" : "dark"
    })

    await transition.ready

    document.documentElement.animate(
      {
        clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${transitionRadius}px at ${x}px ${y}px)`]
      },
      {
        duration: 1000,
        easing: "ease-in-out",
        pseudoElement: "::view-transition-new(root)"
      }
    )
  } else {
    colorMode.preference = isDarkToLight ? "light" : "dark"
  }
}
</script>

<template>
  <button
    class="theme-toggle-button relative h-7 w-14 rounded-full bg-slate-200 transition-colors duration-300 ease-in-out dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 cursor-pointer"
    aria-label="切换主题"
    @click="handleThemeChange"
  >
    <div
      :class="[
        'absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow-md transition-all duration-300 ease-in-out flex items-center justify-center',
        isInitialized && colorMode.value === 'dark' ? 'translate-x-7' : 'translate-x-0',
        'hover:shadow-lg'
      ]"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4">
        <path v-if="isInitialized && colorMode.value === 'dark'" class="text-slate-700" d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z" />
        <g v-else class="text-amber-400">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
        </g>
      </svg>
    </div>
  </button>
</template>
