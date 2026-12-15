<template>
  <div v-if="comparison.members.length" class="flex min-w-0 items-center gap-2">
    <span
      v-if="chars"
      class="flex shrink-0 flex-col items-center rounded-xl bg-base-content/5 px-2 py-1 text-xs text-base-content/70"
      :aria-label="
        '练度已确认达标 ' + matched + ' / ' + comparison.members.length + ' 人'
      "
    >
      练度<strong class="text-sm tabular-nums text-base-content"
        >{{ matched }}/{{ comparison.members.length }}</strong
      >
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
import type { BattleRecordComparison } from "@/utils/battleRecordCompatibility";
import BattleRecordOperator from "./BattleRecordOperator.vue";

const props = defineProps<{
  comparison: BattleRecordComparison;
  chars: ApiGameChar[] | null;
}>();
const matched = computed(() =>
  props.comparison.members.reduce(
    (n, check) => (check.status === "ok" ? n + 1 : n),
    0,
  ),
);
</script>
