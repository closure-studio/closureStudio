<template>
  <section class="space-y-3" aria-label="练度推荐">
    <div
      v-if="loading || complete"
      role="status"
      class="flex items-center justify-between text-sm text-base-content/75"
    >
      {{ loading ? "已查找" : "练度推荐" }} · {{ scanned }} 份
      <button
        v-if="loading"
        class="btn btn-ghost min-h-11"
        aria-label="停止查找"
        @click="cancel"
      >
        取消
      </button>
    </div>
    <BattleRecordList
      :items="visibleRows"
      :loading="loading"
      :error="error"
      :busy="busy"
      :can-adopt="canAdopt"
      :chars="chars"
      :show-collection="showCollection"
      :empty="
        !ready
          ? '请先选择账号和关卡并加载练度'
          : !complete
            ? '已停止查找'
            : rows.length
              ? '已隐藏练度不足的录像'
              : '此关卡暂无分享'
      "
      @adopt="$emit('adopt', $event)"
      @collect="$emit('collect', $event)"
      @retry="scan"
    />
    <nav
      v-if="filteredRows.length > pageSize"
      class="flex flex-wrap items-center justify-between gap-2"
      aria-label="推荐分页"
    >
      <button
        class="btn btn-outline btn-info min-h-11"
        :disabled="page <= 1 || busy"
        aria-label="上一页推荐"
        @click="page--"
      >
        上一页
      </button>
      <span class="text-sm">第 {{ page }} 页</span>
      <button
        class="btn btn-outline btn-info min-h-11"
        :disabled="page * pageSize >= filteredRows.length || busy"
        aria-label="下一页推荐"
        @click="page++"
      >
        下一页
      </button>
    </nav>
  </section>
</template>
<script setup lang="ts">
import { computed, ref, toRef, watch } from "vue";
import type { ApiGameChar } from "@/shared/types/api";
import type { BattleRecord } from "@/shared/types/battleRecord";
import { BattleRecordsApi } from "@/services/battleRecords";
import apiClient from "@/services/apiClient";
import { useBattleRecordRecommendations } from "@/composables/useBattleRecordRecommendations";
import BattleRecordList from "./BattleRecordList.vue";

const props = defineProps<{
  account: string;
  stage: string;
  chars: ApiGameChar[] | null;
  hideShortages: boolean;
  showCollection: boolean;
  canAdopt: boolean;
  busy: boolean;
}>();
defineEmits<{ adopt: [row: BattleRecord]; collect: [row: BattleRecord] }>();
const {
  ready,
  loading,
  complete,
  scanned,
  error,
  rows,
  comparison,
  scan,
  cancel,
} = useBattleRecordRecommendations(
  new BattleRecordsApi(apiClient),
  toRef(props, "account"),
  toRef(props, "stage"),
  toRef(props, "chars"),
);
defineExpose({ scan, loading, ready });
const page = ref(1);
const pageSize = 5;
const filteredRows = computed(() =>
  props.hideShortages
    ? rows.value.filter((row) => comparison(row).status !== "insufficient")
    : rows.value,
);
watch([complete, () => props.hideShortages], () => {
  page.value = 1;
});
const visibleRows = computed(() =>
  filteredRows.value
    .slice((page.value - 1) * pageSize, page.value * pageSize)
    .map((record) => ({ record, comparison: comparison(record) })),
);
</script>
