<template>
  <div class="space-y-4">
    <section
      class="s-card space-y-3"
      aria-labelledby="battle-record-hall-title"
    >
      <h2 id="battle-record-hall-title" class="text-xl font-bold">名人堂</h2>
      <p class="text-sm">感谢每一位分享作业的博士。</p>
      <p class="text-sm text-base-content/75">
        按最新分享分页展示作业与分享者，可按当前页采用统计整理。统计属于单条录像，不是全站贡献排名，也不合并同名分享者。
      </p>
      <label class="form-control w-full">
        <span class="label-text mb-2">当前页排序</span>
        <select
          v-model="order"
          class="select min-h-11 w-full"
          :disabled="loading"
        >
          <option value="latest">最新分享顺序</option>
          <option value="adopters">采用账号数优先（仅当前页）</option>
          <option value="successes">已记录成功次数优先（仅当前页）</option>
        </select>
      </label>
      <button
        class="btn btn-outline btn-info min-h-11"
        :disabled="loading"
        @click="reload"
      >
        刷新分享
      </button>
    </section>
    <p v-if="loading" role="status" class="px-5 text-sm">正在读取分享作业…</p>
    <p v-else-if="error" role="alert" class="px-5 text-sm text-warning">
      {{ error }}
      <button class="btn btn-ghost min-h-11" @click="reload">
        重试加载分享
      </button>
    </p>
    <p v-else-if="!rows.length" role="status" class="px-5 text-sm">
      本页暂无分享作业。发布原始录像后，可在这里看到分享者与作业。
    </p>
    <template v-else>
      <BattleRecordCard
        v-for="record in orderedRows"
        :key="record.replay_hash"
        :record="record"
        :stage-name="stageTitle(record.stage_id)"
        :char-name="charTitle"
        :comparison="compareBattleRecord(record.squad, null, charTitle)"
        :has-box="false"
        :busy="false"
      >
        <template #actions>
          <button
            type="button"
            class="btn btn-outline btn-info btn-sm col-span-3 min-h-11"
            @click="$emit('collect', record)"
          >
            加入合集
          </button>
          <button
            class="btn btn-outline btn-info btn-sm col-span-3 min-h-11"
            @click="$emit('browse-stage', record.stage_id)"
          >
            查看同关录像
          </button></template
        >
      </BattleRecordCard>
    </template>
    <nav
      class="flex flex-wrap items-center justify-center gap-3"
      aria-label="名人堂分页"
    >
      <button
        class="btn btn-outline min-h-11"
        :disabled="loading || page === 1"
        @click="page--"
      >
        上一页
      </button>
      <span class="text-sm">第 {{ page }} 页</span>
      <button
        class="btn btn-outline min-h-11"
        :disabled="loading || !hasNext"
        @click="page++"
      >
        下一页
      </button>
    </nav>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import type { BattleRecord } from "@/shared/types/battleRecord";
import {
  sortBattleRecordPage,
  type BattleRecordPageOrder,
} from "@/utils/battleRecordPresentation";
import apiClient from "@/services/apiClient";
import { BattleRecordsApi } from "@/services/battleRecords";
import { useBattleRecords } from "@/composables/useBattleRecords";
import { compareBattleRecord } from "@/utils/battleRecordCompatibility";
import BattleRecordCard from "@/components/battle-records/BattleRecordCard.vue";

defineProps<{
  stageTitle: (id: string) => string;
  charTitle: (id: string) => string;
}>();
defineEmits<{
  "browse-stage": [stage: string];
  collect: [record: BattleRecord];
}>();
const order = ref<BattleRecordPageOrder>("latest");
const { rows, loading, error, page, hasNext, reload } = useBattleRecords(
  new BattleRecordsApi(apiClient),
  "published",
);
const orderedRows = computed(() =>
  sortBattleRecordPage(rows.value, order.value),
);
</script>
