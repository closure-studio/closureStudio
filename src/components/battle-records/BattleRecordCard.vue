<template>
  <article class="s-card">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="min-w-0 flex-1">
        <h2 class="break-words text-xl font-bold">
          {{ record.metadata.name || stageName }}
        </h2>
        <p v-if="record.metadata.name && record.metadata.name !== stageName"
          class="break-words text-sm text-base-content/75">
          {{ stageName }}
        </p>
        <p class="break-all text-xs text-base-content/75">
          {{
            "account" in record
              ? `账号：${record.account}`
              : `分享者：${record.nickname || "未命名博士"}`
          }}
        </p>
      </div>
      <span v-if="'account' in record" class="badge badge-outline shrink-0">
        {{
          record.source_replay_hash
            ? "采用生成"
            : record.published_at !== null
              ? "已发布"
              : "未发布"
        }}
      </span>
    </div>
    <p
      v-if="record.metadata.description"
      class="mt-1 whitespace-pre-wrap break-words text-sm"
    >
      {{ record.metadata.description }}
    </p>
    <p
      class="mt-1 text-xs text-base-content/75"
      title="仅统计已记录的采用结果"
    >
      {{ record.stats.adopter_count }} 个账号采用 · 成功
      {{ record.stats.success_count }} / {{ record.stats.total_count }} 次
    </p>
    <p
      v-if="hasBox"
      class="mt-1 text-sm"
      :class="
        comparison.status === 'insufficient'
          ? 'text-warning'
          : 'text-base-content/75'
      "
    >
      {{
        comparison.status === "insufficient"
          ? `练度不足 ${comparison.shortages.length} 项`
          : comparison.status === "unknown" ? "部分练度待确认" : "练度相符"
      }}
    </p>
    <details class="collapse collapse-arrow mt-2">
      <summary class="collapse-title min-h-11 py-3 text-sm font-medium">
        编队详情（{{ record.squad?.length ?? "未知" }}）
      </summary>
      <div class="collapse-content space-y-3 text-sm">
        <ul v-if="record.squad?.length" class="space-y-2">
          <li
            v-for="(member, index) in record.squad"
            :key="`${member.char_id}-${index}`"
            class="break-words"
          >
            <span class="font-medium">{{ charName(member.char_id) }}</span>
            <span class="text-base-content/75">
              · 精{{ member.evolve_phase }} Lv.{{ member.level }} · 潜能{{
                member.potential_rank + 1
              }}
              · {{ describeRecordSkill(member, chars ?? null) }}</span
            >
            <p
              v-if="member.tmpl_id || member.uniequip_id"
              class="break-all text-xs text-base-content/75"
            >
              {{ describeRecordEquipment(member) }}
            </p>
          </li>
        </ul>
        <p v-else>暂无编队信息。</p>
        <ul
          v-if="comparison.shortages.length"
          class="list-inside list-disc space-y-1 text-warning"
        >
          <li v-for="item in comparison.shortages" :key="item">{{ item }}</li>
        </ul>
        <ul class="list-inside list-disc space-y-1 text-base-content/75">
          <li v-for="item in comparison.unknowns" :key="item">{{ item }}</li>
        </ul>
      </div>
    </details>
    <div v-if="'account' in record || $slots.actions" class="mt-3 grid max-w-sm grid-cols-3 gap-2">
      <template v-if="'account' in record">
        <button
          type="button"
          class="btn btn-outline btn-info btn-sm min-h-11 whitespace-nowrap px-2"
          :disabled="busy"
          @click="$emit('edit', record)"
        >
          编辑信息
        </button>
        <button
          v-if="record.published_at !== null"
          type="button"
          class="btn btn-outline btn-warning btn-sm min-h-11 whitespace-nowrap px-2"
          :disabled="busy"
          @click="$emit('publication', record, false)"
        >
          撤回发布
        </button>
        <button
          v-else-if="!record.source_replay_hash"
          type="button"
          class="btn btn-info btn-sm min-h-11 whitespace-nowrap px-2"
          :disabled="busy"
          @click="$emit('publication', record, true)"
        >
          发布录像
        </button>
      </template>
      <slot name="actions" />
    </div>
  </article>
</template>

<script setup lang="ts">
import type { BattleRecord } from "@/shared/types/battleRecord";
import type { ApiGameChar } from "@/shared/types/api";
import { describeRecordSkill, describeRecordEquipment } from "@/utils/battleRecordPresentation";
import type { BattleRecordComparison } from "@/utils/battleRecordCompatibility";

defineProps<{
  record: BattleRecord;
  stageName: string;
  charName: (id: string) => string;
  comparison: BattleRecordComparison;
  hasBox: boolean;
  chars?: ApiGameChar[] | null;
  busy: boolean;
}>();
defineEmits<{
  edit: [record: BattleRecord];
  publication: [record: BattleRecord, published: boolean];
}>();
</script>

<style scoped>
/* Keep touch targets above the legacy global 40px small-button height. */
.btn-sm,
:slotted(.btn-sm) {
  min-height: 2.75rem;
}
</style>
