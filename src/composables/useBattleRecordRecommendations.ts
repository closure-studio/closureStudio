import { computed, onScopeDispose, ref, watch, type Ref } from "vue";
import type { ApiGameChar } from "@/shared/types/api";
import type { BattleRecord } from "@/shared/types/battleRecord";
import { BATTLE_RECORD_PAGE_SIZE } from "@/services/battleRecords";
import type { BattleRecordsApi } from "@/services/battleRecords";
import {
  compareBattleRecord,
  type BattleRecordComparison,
} from "@/utils/battleRecordCompatibility";

export function useBattleRecordRecommendations(
  api: Pick<BattleRecordsApi, "list">,
  account: Ref<string>,
  stage: Ref<string>,
  chars: Ref<ApiGameChar[] | null>,
) {
  const rows = ref<BattleRecord[]>([]);
  const checks = new Map<string, BattleRecordComparison>();
  const loading = ref(false),
    complete = ref(false),
    scanned = ref(0),
    pages = ref(0),
    error = ref("");
  const ready = computed(
    () => !!account.value && !!stage.value && chars.value !== null,
  );
  let request = 0,
    disposed = false;
  const comparison = (row: BattleRecord) => checks.get(row.replay_hash)!;
  function cancel() {
    checks.clear();
    request++;
    loading.value = false;
    complete.value = false;
    rows.value = [];
    scanned.value = 0;
    pages.value = 0;
    error.value = "";
  }
  async function scan() {
    if (!ready.value || loading.value || disposed) return;
    cancel();
    const id = request;
    const roster = chars.value;
    const selectedStage = stage.value;
    loading.value = true;
    const records = new Map<string, BattleRecord>();
    try {
      for (let page = 1; ; page++) {
        const result = await api.list("published", {
          stage: selectedStage,
          page,
        });
        if (disposed || id !== request) return;
        const before = records.size;
        for (const row of result) {
          if (row.stage_id !== selectedStage)
            throw new Error("查询结果关卡不一致，请刷新重试");
          records.set(row.replay_hash, row);
        }
        scanned.value = records.size;
        pages.value++;
        if (result.length < BATTLE_RECORD_PAGE_SIZE) break;
        if (records.size === before)
          throw new Error("分页结果重复，请刷新重试");
      }
      for (const [hash, row] of records)
        checks.set(hash, compareBattleRecord(row.squad, roster));
      const score = (row: BattleRecord) =>
        Number(comparison(row).status === "insufficient");
      rows.value = [...records.values()].sort(
        (a, b) =>
          score(a) - score(b) ||
          (b.published_at ?? 0) - (a.published_at ?? 0) ||
          a.replay_hash.localeCompare(b.replay_hash),
      );
      complete.value = true;
    } catch (cause) {
      if (!disposed && id === request)
        error.value =
          cause instanceof Error ? cause.message : "查找失败，请重试";
    } finally {
      if (!disposed && id === request) loading.value = false;
    }
  }
  watch([account, stage, chars], cancel, { flush: "sync" });
  watch(
    [account, stage, chars],
    () => {
      void scan();
    },
    { immediate: true, flush: "post" },
  );
  onScopeDispose(() => {
    cancel();
    disposed = true;
  });
  return {
    rows,
    comparison,
    loading,
    complete,
    scanned,
    pages,
    error,
    ready,
    scan,
    cancel,
  };
}
