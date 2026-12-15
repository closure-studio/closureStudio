<template>
  <div ref="panel" class="flex items-center gap-2 sm:gap-4 tabular-nums">
    <div
      role="img"
      :aria-label="
        rate === null ? '新录像，暂无使用记录' : '成功率 ' + rate + '%'
      "
      class="relative grid size-18 shrink-0 place-items-center rounded-full sm:size-21"
      :class="
        rate === null
          ? 'text-base-content/60'
          : rate >= 80
            ? 'text-emerald-400'
            : rate >= 50
              ? 'text-info'
              : 'text-red-400'
      "
    >
      <svg
        viewBox="0 0 80 80"
        class="absolute inset-0 -rotate-90"
        fill="none"
        stroke="currentColor"
        stroke-width="6"
        aria-hidden="true"
      >
        <circle cx="40" cy="40" r="36" opacity=".15" />
        <circle
          v-if="rate"
          cx="40"
          cy="40"
          r="36"
          pathLength="100"
          stroke-linecap="round"
          stroke-dasharray="100"
          :stroke-dashoffset="100 - rate * progress"
        />
      </svg>
      <strong class="text-xl tracking-tight sm:text-2xl">{{
        rate === null ? "新" : count(rate) + "%"
      }}</strong>
    </div>
    <dl v-if="!ringOnly" class="grid min-w-0 flex-1 grid-cols-3 text-center">
      <div v-for="item in metrics" :key="item.key" class="min-w-0">
        <dt
          class="flex flex-col items-center gap-1 text-xs text-base-content/70"
        >
          <Icon :icon="item.icon" class="size-4" aria-hidden="true" />{{
            item.label
          }}
        </dt>
        <dd
          class="break-all text-lg font-bold leading-tight sm:text-xl"
          :aria-label="stats[item.key] + item.unit"
        >
          {{ count(stats[item.key])
          }}<small class="text-xs font-normal text-base-content/70">{{
            item.unit
          }}</small>
        </dd>
      </div>
    </dl>
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, useTemplateRef } from "vue";
import { Icon } from "@iconify/vue";
import type { BattleRecord } from "@/shared/types/battleRecord";
import { battleRecordSuccessRate } from "@/utils/battleRecordPresentation";

const props = defineProps<{
  stats: BattleRecord["stats"];
  ringOnly?: boolean;
}>();
const metrics = [
  {
    key: "total_count",
    icon: "mdi-play-circle-outline",
    label: "使用",
    unit: "次",
  },
  {
    key: "success_count",
    icon: "mdi-check-circle-outline",
    label: "成功",
    unit: "次",
  },
  {
    key: "adopter_count",
    icon: "mdi-account-multiple-outline",
    label: "在用",
    unit: "人",
  },
] as const;
const rate = computed(() => battleRecordSuccessRate(props.stats));
const panel = useTemplateRef("panel");
const progress = ref(1);
const count = (value: number) => Math.round(value * progress.value);
let observer: IntersectionObserver | undefined;
let frame: number | undefined;
onMounted(() => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduced.matches || !window.IntersectionObserver) return;
  progress.value = 0;
  observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting || !panel.value) return;
    observer?.disconnect();
    const start = performance.now();
    function tick(now: number) {
      const t = reduced.matches
        ? 1
        : Math.min(1, Math.max(0, now - start) / 650);
      progress.value = 1 - (1 - t) ** 3;
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  });
  observer.observe(panel.value!);
});
onBeforeUnmount(() => {
  observer?.disconnect();
  if (frame !== undefined) cancelAnimationFrame(frame);
});
</script>
