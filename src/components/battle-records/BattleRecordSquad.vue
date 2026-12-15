<template>
  <div v-if="comparison.members.length" class="flex min-w-0 items-center gap-2">
    <span
      v-if="chars !== null"
      role="img"
      class="flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-xs font-bold tabular-nums"
      :class="pill.color"
      :aria-label="pill.ariaLabel ?? pill.label"
    >
      <Icon :icon="pill.icon" aria-hidden="true" />
      {{ pill.label }}
    </span>
    <ul
      class="flex min-w-0 gap-2 overflow-x-auto overscroll-x-contain p-1"
      aria-label="编队"
    >
      <li
        v-for="(check, index) in comparison.members"
        :key="check.member.char_id + '-' + index"
        class="shrink-0"
      >
        <BattleRecordOperator :check="check" :chars="chars" />
      </li>
    </ul>
  </div>
  <p v-else class="flex items-center gap-2 text-sm text-base-content/65">
    <Icon icon="mdi-account-group-outline" aria-hidden="true" />暂无编队信息
  </p>
</template>
<script setup lang="ts">
import { computed } from "vue";
import { Icon } from "@iconify/vue";
import type { ApiGameChar } from "@/shared/types/api";
import {
  isShortage,
  type BattleRecordComparison,
} from "@/utils/battleRecordCompatibility";
import BattleRecordOperator from "./BattleRecordOperator.vue";

const props = defineProps<{
  comparison: BattleRecordComparison;
  chars: ApiGameChar[] | null;
}>();
const pill = computed(() => {
  let shortages = 0;
  let unknown = false;
  for (const check of props.comparison.members) {
    if (isShortage(check)) shortages++;
    else if (check.status === "unknown") unknown = true;
  }
  if (shortages)
    return {
      label: `缺 ${shortages} 人`,
      ariaLabel: `练度不足或未拥有 ${shortages} 人`,
      icon: "mdi-alert-circle-outline",
      color: "bg-amber-400/15 text-amber-400",
    };
  return {
    label: unknown ? "未见不足" : "练度够",
    icon: "mdi-check",
    color: unknown
      ? "bg-emerald-400/10 text-emerald-400/75"
      : "bg-emerald-400/15 text-emerald-400",
  };
});
</script>
