<template>
  <article
    class="record-card grid min-w-0 gap-3 rounded-2xl border border-base-content/10 p-3 sm:p-4"
  >
    <div
      class="grid min-w-0 grid-cols-1 items-center gap-3 sm:grid-cols-[minmax(0,1fr)_18rem]"
    >
      <header class="min-w-0 space-y-1">
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h2
            class="break-all text-2xl font-bold leading-tight tracking-tight sm:text-3xl"
          >
            {{ stage?.code || record.stage_id }}
          </h2>
          <span class="break-all text-sm text-base-content/75">{{
            stage?.name
          }}</span>
          <span
            v-if="'account' in record"
            class="badge badge-sm border-0"
            :class="
              record.published_at !== null
                ? 'bg-info/15 text-info'
                : 'badge-ghost'
            "
          >
            {{
              record.source_replay_hash
                ? "采用所得"
                : record.published_at !== null
                  ? "已公开"
                  : "未公开"
            }}
          </span>
        </div>
        <p v-if="record.metadata.name" class="break-all text-sm font-medium">
          {{ record.metadata.name }}
        </p>
        <p class="flex items-center gap-1 text-xs text-base-content/65">
          <Icon
            icon="mdi-account-circle-outline"
            class="size-4 shrink-0"
            aria-hidden="true"
          />
          <span class="truncate">{{
            "account" in record
              ? record.account
              : record.nickname || "未命名博士"
          }}</span>
          <time
            v-if="time"
            :datetime="time.toISOString()"
            :title="time.toLocaleString('zh-CN')"
            class="shrink-0"
            >· {{ relative }}</time
          >
        </p>
      </header>
      <BattleRecordPerformance :stats="record.stats" />
    </div>
    <p
      v-if="record.metadata.description"
      class="min-w-0 whitespace-pre-wrap wrap-anywhere text-sm text-base-content/80"
    >
      {{ record.metadata.description }}
    </p>
    <div
      class="flex min-w-0 flex-col gap-2 border-t border-base-content/10 pt-2 sm:flex-row sm:items-center"
    >
      <BattleRecordSquad
        class="flex-1"
        :comparison="comparison"
        :chars="chars"
      />
      <div
        v-if="'account' in record || canAdopt || $slots.actions"
        class="flex flex-wrap items-center justify-end gap-2 empty:hidden sm:max-w-1/2"
      >
        <template v-if="'account' in record">
          <button
            type="button"
            class="btn btn-ghost min-h-11 px-2 max-sm:grow"
            :disabled="busy"
            @click="$emit('edit', record)"
          >
            <Icon icon="mdi-pencil-outline" aria-hidden="true" />编辑
          </button>
          <button
            v-if="record.published_at !== null || !record.source_replay_hash"
            type="button"
            class="btn min-h-11 px-3 max-sm:grow"
            :class="record.published_at === null ? 'btn-info' : 'btn-outline'"
            :disabled="busy"
            @click="$emit('publication', record, record.published_at === null)"
          >
            {{ record.published_at === null ? "公开" : "取消公开" }}
          </button>
        </template>
        <slot name="actions" />
        <button
          v-if="canAdopt"
          type="button"
          class="btn btn-info min-h-11 max-sm:w-full sm:px-6"
          :disabled="busy"
          @click="$emit('adopt', record)"
        >
          <Icon icon="mdi-play" class="size-5" aria-hidden="true" />使用
        </button>
      </div>
    </div>
  </article>
</template>
<script setup lang="ts">
import { computed } from "vue";
import { Icon } from "@iconify/vue";
import { formatDistanceToNowStrict, fromUnixTime, isValid } from "date-fns";
import { zhCN } from "date-fns/locale";
import { assets } from "@/services/assets";
import type { BattleRecord } from "@/shared/types/battleRecord";
import type { ApiGameChar } from "@/shared/types/api";
import type { BattleRecordComparison } from "@/utils/battleRecordCompatibility";
import BattleRecordPerformance from "./BattleRecordPerformance.vue";
import BattleRecordSquad from "./BattleRecordSquad.vue";

const props = defineProps<{
  record: BattleRecord;
  comparison: BattleRecordComparison;
  chars: ApiGameChar[] | null;
  busy: boolean;
  canAdopt?: boolean;
}>();
defineEmits<{
  edit: [record: BattleRecord];
  publication: [record: BattleRecord, published: boolean];
  adopt: [record: BattleRecord];
}>();
const stage = computed(() => assets.value.stages.value[props.record.stage_id]);
const time = computed(() => {
  const record = props.record;
  const date = fromUnixTime(
    "account" in record
      ? (record.published_at ?? record.created_at)
      : record.published_at,
  );
  return isValid(date) ? date : null;
});
const relative = computed(
  () =>
    time.value &&
    formatDistanceToNowStrict(time.value, { locale: zhCN, addSuffix: true }),
);
</script>
<style scoped>
.record-card {
  background: linear-gradient(115deg, #332e27, #242321 48%, #242424);
  grid-template-columns: minmax(0, 1fr);
}
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .record-card {
    transition:
      translate 0.2s,
      border-color 0.2s;
  }
  .record-card:hover {
    translate: 0 -2px;
    border-color: var(--color-info);
  }
}
</style>
