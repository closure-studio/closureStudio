import { computed, onScopeDispose, ref, watch, type Ref } from "vue";
import type { ApiGameChar } from "@/shared/types/api";
import type { PublishedBattleRecord } from "@/shared/types/battleRecord";
import type { BattleRecordsApi } from "@/services/battleRecords";
import { compareBattleRecord } from "@/utils/battleRecordCompatibility";

export function useBattleRecordRecommendations(
  api: Pick<BattleRecordsApi, "scanPublished">,
  account: Ref<string>, stage: Ref<string>, chars: Ref<ApiGameChar[] | null>,
) {
  const rows = ref<PublishedBattleRecord[]>([]);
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
    const records = new Map<string, PublishedBattleRecord>(); const seen = new Set<string>();
    let cursor = "";
    try {
      do {
        if (seen.has(cursor)) throw new Error("扫描游标重复，请刷新重试");
        seen.add(cursor);
        const result = await api.scanPublished(selectedStage, cursor);
        if (disposed || id !== request) return;
        for (const row of result.records) {
          if (row.stage_id !== selectedStage) throw new Error("扫描结果关卡不一致");
          records.set(row.replay_hash, row);
        }
        scanned.value = records.size; pages.value++;
        cursor = result.next_cursor;
      } while (cursor);
      const priority = { compatible: 0, unknown: 1, insufficient: 2 };
      rows.value = [...records.values()].map((row) => ({ row, score: priority[compareBattleRecord(row.squad, roster).status] }))
        .sort((a, b) => a.score - b.score || b.row.published_at - a.row.published_at || a.row.replay_hash.localeCompare(b.row.replay_hash))
        .map(({ row }) => row);
      complete.value = true;
    } catch (cause) {
      if (!disposed && id === request) error.value = cause instanceof Error ? cause.message : "扫描失败，请重试";
    } finally { if (!disposed && id === request) loading.value = false; }
  }
  watch([account, stage, chars], cancel, { flush: "sync" });
  watch([account, stage, chars], () => { void scan(); }, { immediate: true, flush: "post" });
  onScopeDispose(() => { cancel(); disposed = true; });
  return { rows, loading, complete, scanned, pages, error, ready, scan, cancel };
}
