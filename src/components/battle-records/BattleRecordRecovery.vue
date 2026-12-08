<template>
  <section aria-label="失败自动换源" class="s-card space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-xl font-bold">失败自动换源</h2>
      <button type="button" class="btn btn-outline btn-info min-h-11" :disabled="!account || state.loading.value || state.busy.value" aria-label="刷新换源设置" @click="state.reload">刷新</button>
    </div>
    <p class="text-sm text-base-content/75">代理失败后自动换一份作业，仍失败则停止。</p>
    <p v-if="!account" class="text-sm">请先选择自己的托管账号。</p>
    <p v-if="state.loading.value" role="status" class="text-sm">正在读取换源设置…</p>
    <p v-if="state.error.value" role="alert" class="break-words text-sm text-warning">{{ state.error.value }}</p>
    <p v-if="state.notice.value" role="status" class="text-sm">{{ state.notice.value }}</p>
    <label class="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm">
      <span>{{ state.busy.value ? '保存中…' : state.enabled.value ? '自动换源：已开启' : '自动换源：已关闭' }}</span>
      <input type="checkbox" role="switch" class="toggle toggle-sm toggle-info" :checked="state.enabled.value" :aria-checked="state.enabled.value" :disabled="!state.ready.value || state.busy.value || state.loading.value" @click.prevent="toggle" />
    </label>
    <details v-if="state.ready.value" class="collapse collapse-arrow">
      <summary class="collapse-title min-h-11 py-3 text-sm font-medium">最近换源记录</summary>
      <div class="collapse-content space-y-2">
      <p v-if="!state.rows.value.length" class="text-sm text-base-content/75">暂无换源记录。</p>
      <ul class="space-y-2">
        <li v-for="row in state.rows.value" :key="row.id" class="space-y-1 rounded-lg bg-base-100 px-3 py-3 text-sm">
          <p class="break-words">{{ stageTitle(row.stage_id) }} · {{ row.status === 'stopped' ? '已停止自动重打' : ADOPTION_STATE_LABELS[row.status] }}</p>
          <p v-if="row.reason" class="break-words text-warning">{{ reasons[row.reason] || ADOPTION_REASON_LABELS[row.reason] || `原因：${row.reason}` }}</p>
        </li>
      </ul>
      </div>
    </details>
    <AdaptiveDialog v-model:open="confirmOpen" title="开启自动换源">
      <div class="space-y-4 p-4 md:p-6">
        <p class="break-all text-sm">目标账号：{{ account }}</p>
        <p class="text-sm">最多换一份作业，不保证三星。失败或结果不明时停止，不再自动重试。</p>
        <p class="text-sm">可能替换第一编队和编队名、覆盖原代理，并按托管设置消耗理智及恢复道具。</p>
        <p class="text-sm">关闭不会中止已开始的作战；重启、编辑任务或重新开启也不会恢复重试次数。</p>
        <div class="flex flex-wrap justify-end gap-2">
          <button type="button" class="btn btn-ghost min-h-11" @click="confirmOpen = false">暂不开启</button>
          <button type="button" class="btn btn-info min-h-11" :disabled="!state.ready.value || state.busy.value" @click="enable">确认开启</button>
        </div>
      </div>
    </AdaptiveDialog>
  </section>
</template>
<script setup lang="ts">
import { computed, ref, watch } from "vue";
import AdaptiveDialog from "@/shared/components/overlay/AdaptiveDialog.vue";
import { BattleRecordsApi } from "@/services/battleRecords";
import apiClient from "@/services/apiClient";
import { useBattleRecovery } from "@/composables/useBattleRecovery";
import { ADOPTION_REASON_LABELS, ADOPTION_STATE_LABELS } from "@/shared/types/battleRecord";
const props = defineProps<{ account: string; stageTitle: (id: string) => string }>();
const state = useBattleRecovery(new BattleRecordsApi(apiClient), computed(() => props.account), computed(() => true));
const confirmOpen = ref(false);
const reasons: Record<string, string> = { no_suitable_source: "没有适合当前练度的作业", already_attempted: "已尝试换源，不再重试", recovery_disabled: "已关闭换源，未执行", recovery_permission_revoked: "权限已变更，未执行", candidate_scan_limit: "可选录像过多，自动换源已停止" };
watch(() => props.account, () => { confirmOpen.value = false; }, { flush: "sync" });
function toggle() { if (state.enabled.value) void state.setEnabled(false); else confirmOpen.value = true; }
async function enable() { confirmOpen.value = false; await state.setEnabled(true); }
</script>
