<template>
  <section class="space-y-3" aria-label="跨页推荐">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 px-5">
      <label class="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
        <input
          :checked="hideShortages"
          type="checkbox"
          class="checkbox checkbox-sm shrink-0"
          :aria-describedby="!chars ? 'recommendation-filter-help' : undefined"
          @change="
            $emit(
              'update:hideShortages',
              ($event.target as HTMLInputElement).checked,
            )
          "
        />
        隐藏练度不足的录像
      </label>
      <button
        type="button"
        class="btn btn-outline btn-info btn-sm ml-auto min-h-11"
        :disabled="!state.ready.value || state.loading.value || busy"
        :aria-label="state.error.value ? '重试推荐录像' : '刷新推荐录像'"
        @click="state.scan"
      >
        {{ state.error.value ? "重试" : "刷新录像" }}
      </button>
      <p
        v-if="!chars"
        id="recommendation-filter-help"
        class="w-full text-xs text-base-content/75"
      >
        选择账号并加载练度后生效
      </p>
    </div>
    <p v-if="state.complete.value" role="status" class="px-5 text-sm">
      已找到 {{ state.scanned.value }} 份录像，已按账号练度排列
    </p>
    <p v-if="!state.ready.value" class="px-5 text-sm text-base-content/75">
      请先选择账号和关卡。
    </p>
    <p v-if="state.loading.value" role="status" class="px-5 text-sm">
      正在查找，已查看 {{ state.scanned.value }} 份录像…
      <button
        type="button"
        class="btn btn-ghost min-h-11"
        @click="state.cancel"
        aria-label="停止查找"
      >
        取消
      </button>
    </p>
    <p
      v-if="state.error.value"
      role="alert"
      class="break-words px-5 text-sm text-warning"
    >
      {{ state.error.value }}
    </p>
    <details
      v-if="state.complete.value"
      class="px-5 text-xs text-base-content/75"
    >
      <summary class="cursor-pointer py-2">推荐依据与资料限制</summary>
      按本次读取的该关卡分享录像比较已知练度，优先展示未发现不足的录像；分享变动可能影响分页。基础技能等级、模组及其他形态资料仍可能未知，不保证三星或全库最优。
    </details>
    <template v-if="state.complete.value">
      <p v-if="!filteredRows.length" class="px-5 text-sm text-base-content/75">
        {{
          state.rows.value.length
            ? "练度不足的录像已隐藏，可取消筛选。"
            : "此关卡暂无分享录像。"
        }}
      </p>
      <BattleRecordCard
        v-for="row in visibleRows"
        :key="row.replay_hash"
        :record="row"
        :stage-name="stageTitle(row.stage_id)"
        :char-name="charTitle"
        :comparison="compareBattleRecord(row.squad, chars, charTitle)"
        :has-box="!!chars"
        :chars="chars"
        :busy="busy"
      >
        <template #actions>
          <button
            v-if="canAdopt"
            type="button"
            class="btn btn-outline btn-info btn-sm min-h-11 whitespace-nowrap px-1 sm:px-2"
            :disabled="busy"
            @click="$emit('adopt', row)"
          >
            采用此录像
          </button>
          <button
            type="button"
            class="btn btn-outline btn-info btn-sm min-h-11 whitespace-nowrap px-1 sm:px-2"
            :disabled="busy"
            v-if="showCollection"
            @click="$emit('collect', row)"
          >
            加入合集
          </button>
        </template>
      </BattleRecordCard>
      <nav
        v-if="filteredRows.length > RECOMMENDATION_PAGE_SIZE"
        class="flex flex-wrap items-center justify-between gap-2"
        aria-label="推荐分页"
      >
        <button
          type="button"
          class="btn btn-outline btn-info min-h-11"
          :disabled="page <= 1"
          aria-label="上一页推荐"
          @click="page--"
        >
          上一页
        </button>
        <span class="text-sm">第 {{ page }} 页</span>
        <button
          type="button"
          class="btn btn-outline btn-info min-h-11"
          :disabled="page * RECOMMENDATION_PAGE_SIZE >= filteredRows.length"
          aria-label="下一页推荐"
          @click="page++"
        >
          下一页
        </button>
      </nav>
    </template>
  </section>
</template>
<script setup lang="ts">
import { computed, ref, toRef, watch } from "vue";
import type { ApiGameChar } from "@/shared/types/api";
import type { BattleRecord } from "@/shared/types/battleRecord";
import { BattleRecordsApi } from "@/services/battleRecords";
import apiClient from "@/services/apiClient";
import { useBattleRecordRecommendations } from "@/composables/useBattleRecordRecommendations";
import { compareBattleRecord } from "@/utils/battleRecordCompatibility";
import BattleRecordCard from "./BattleRecordCard.vue";
const props = defineProps<{
  account: string;
  stage: string;
  chars: ApiGameChar[] | null;
  hideShortages: boolean;
  stageTitle: (id: string) => string;
  charTitle: (id: string) => string;
  showCollection?: boolean;
  canAdopt: boolean;
  busy: boolean;
}>();
defineEmits<{
  adopt: [row: BattleRecord];
  collect: [row: BattleRecord];
  "update:hideShortages": [value: boolean];
}>();
const state = useBattleRecordRecommendations(
  new BattleRecordsApi(apiClient),
  toRef(props, "account"),
  toRef(props, "stage"),
  toRef(props, "chars"),
);
const page = ref(1);
const RECOMMENDATION_PAGE_SIZE = 5;
const filteredRows = computed(() =>
  state.rows.value.filter(
    (row) =>
      !props.hideShortages ||
      !props.chars ||
      compareBattleRecord(row.squad, props.chars).status !== "insufficient",
  ),
);
watch([state.complete, () => props.hideShortages], () => {
  page.value = 1;
});
const visibleRows = computed(() =>
  filteredRows.value.slice(
    (page.value - 1) * RECOMMENDATION_PAGE_SIZE,
    page.value * RECOMMENDATION_PAGE_SIZE,
  ),
);
</script>

<style scoped>
.btn-sm {
  min-height: 2.75rem;
}
</style>
