import { computed, onScopeDispose, ref, watch, type Ref } from "vue";
import type { ApiGameChar } from "@/shared/types/api";
import type { BattleRecord } from "@/shared/types/battleRecord";
import { BATTLE_RECORD_PAGE_SIZE } from "@/services/battleRecords";
import type { BattleRecordsApi } from "@/services/battleRecords";
import { compareBattleRecord } from "@/utils/battleRecordCompatibility";

export function useBattleRecordRecommendations(
  api: Pick<BattleRecordsApi, "list">,
  account: Ref<string>, stage: Ref<string>, chars: Ref<ApiGameChar[] | null>,
) {
  const rows = ref<BattleRecord[]>([]);
  const loading = ref(false), complete = ref(false), scanned = ref(0), pages = ref(0), error = ref("");
  const ready = computed(() => !!account.value && !!stage.value && chars.value !== null);
  let request = 0, disposed = false;
  function cancel() {
    request++; loading.value = false; complete.value = false; rows.value = [];
    scanned.value = 0; pages.value = 0; error.value = "";
  }
  async function scan() {
    if (!ready.value || loading.value || disposed) return;
    cancel(); const id = request; const roster = chars.value; const selectedStage = stage.value;
    loading.value = true;
    const records = new Map<string, BattleRecord>();
    try {
      for (let page = 1; ; page++) {
        const result = await api.list("published", { stage: selectedStage, page });
        if (disposed || id !== request) return;
        const before = records.size;
        for (const row of result) {
          if (row.stage_id !== selectedStage) throw new Error("查询结果关卡不一致，请刷新重试");
          records.set(row.replay_hash, row);
        }
        scanned.value = records.size; pages.value++;
        if (result.length < BATTLE_RECORD_PAGE_SIZE) break;
        if (records.size === before) throw new Error("分页结果重复，请刷新重试");
      }
      const priority = { compatible: 0, unknown: 1, insufficient: 2 };
      rows.value = [...records.values()].map((row) => ({ row, score: priority[compareBattleRecord(row.squad, roster).status] }))
        .sort((a, b) => a.score - b.score || (b.row.published_at ?? 0) - (a.row.published_at ?? 0) || a.row.replay_hash.localeCompare(b.row.replay_hash))
        .map(({ row }) => row);
      complete.value = true;
    } catch (cause) {
      if (!disposed && id === request) error.value = cause instanceof Error ? cause.message : "查找失败，请重试";
    } finally { if (!disposed && id === request) loading.value = false; }
  }
  watch([account, stage, chars], cancel, { flush: "sync" });
  watch([account, stage, chars], () => { void scan(); }, { immediate: true, flush: "post" });
  onScopeDispose(() => { cancel(); disposed = true; });
  return { rows, loading, complete, scanned, pages, error, ready, scan, cancel };
}
