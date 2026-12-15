<template>
  <div v-if="loading" role="status" aria-label="正在加载录像" class="space-y-3">
    <div
      v-for="n in 3"
      :key="n"
      class="space-y-4 rounded-2xl border border-base-content/10 p-4"
      aria-hidden="true"
    >
      <div class="flex items-center gap-4">
        <div class="skeleton size-18 shrink-0 rounded-full" />
        <div class="grow space-y-3">
          <div class="skeleton h-5 w-2/3" />
          <div class="skeleton h-3" />
        </div>
      </div>
      <div class="skeleton h-11" />
    </div>
  </div>
  <div
    v-else-if="error"
    role="alert"
    class="flex items-center gap-2 text-sm text-error"
  >
    <Icon
      icon="mdi-alert-circle-outline"
      class="size-5 shrink-0"
      aria-hidden="true"
    />
    <span class="break-all">{{ error }}</span>
    <button
      class="btn btn-ghost ml-auto min-h-11 shrink-0"
      :disabled="busy"
      @click="$emit('retry')"
    >
      重试
    </button>
  </div>
  <p
    v-else-if="!items.length"
    role="status"
    class="flex items-center justify-center gap-2 py-10 text-sm text-base-content/70"
  >
    <Icon icon="mdi-movie-open-outline" class="size-6" aria-hidden="true" />{{
      empty
    }}
  </p>
  <TransitionGroup v-else appear name="record" tag="div" class="space-y-3">
    <BattleRecordCard
      v-for="({ record, comparison }, index) in items"
      :key="record.replay_hash"
      :style="{ '--delay': Math.min(index, 6) * 45 + 'ms' }"
      :record="record"
      :comparison="comparison"
      :chars="chars"
      :busy="busy"
      :can-adopt="canAdopt"
      @edit="$emit('edit', $event)"
      @publication="(row, published) => $emit('publication', row, published)"
      @adopt="$emit('adopt', $event)"
    >
      <template v-if="showCollection && record.published_at !== null" #actions>
        <button
          type="button"
          class="btn btn-outline btn-info min-h-11"
          :disabled="busy"
          @click="$emit('collect', record)"
        >
          加入合集
        </button>
      </template>
    </BattleRecordCard>
  </TransitionGroup>
</template>
<script setup lang="ts">
import { Icon } from "@iconify/vue";
import type { ApiGameChar } from "@/shared/types/api";
import type { BattleRecord } from "@/shared/types/battleRecord";
import type { BattleRecordComparison } from "@/utils/battleRecordCompatibility";
import BattleRecordCard from "./BattleRecordCard.vue";

defineProps<{
  items: { record: BattleRecord; comparison: BattleRecordComparison }[];
  chars: ApiGameChar[] | null;
  loading: boolean;
  error: string;
  empty: string;
  busy: boolean;
  canAdopt: boolean;
  showCollection: boolean;
}>();
defineEmits<{
  edit: [record: BattleRecord];
  publication: [record: BattleRecord, published: boolean];
  adopt: [record: BattleRecord];
  collect: [record: BattleRecord];
  retry: [];
}>();
</script>
<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .record-enter-active {
    animation: enter 0.28s ease-out var(--delay) backwards;
  }
  @keyframes enter {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
  }
}
</style>
