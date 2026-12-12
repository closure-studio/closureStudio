import { onScopeDispose, ref, watch, type Ref } from "vue";
import type { BattleTask } from "@/shared/types/battle";
import type { ApiGameLogEntry } from "@/shared/types/api";
import type { BattleRecordsApi } from "@/services/battleRecords";

const message = (cause: unknown) =>
  cause instanceof Error ? cause.message : "请求失败，请稍后重试";

export function useBattleRecordTasks(
  api: Pick<BattleRecordsApi, "tasks" | "logs">,
  account: Ref<string>,
) {
  const tasks = ref<BattleTask[]>([]);
  const logs = ref<ApiGameLogEntry[]>([]);
  const loading = ref(false);
  const logsLoading = ref(false);
  const error = ref("");
  const logsError = ref("");
  const hasMore = ref(false);
  let queueRequest = 0;
  let logRequest = 0;
  let disposed = false;

  async function reload() {
    if (disposed) return;
    const request = ++queueRequest;
    const selected = account.value;
    tasks.value = [];
    error.value = "";
    loading.value = !!selected;
    if (!selected) return;
    try {
      const result = await api.tasks(selected);
      if (!disposed && request === queueRequest) tasks.value = result;
    } catch (cause) {
      if (!disposed && request === queueRequest) error.value = message(cause);
    } finally {
      if (!disposed && request === queueRequest) loading.value = false;
    }
  }

  async function loadLogs(reset = false) {
    if (disposed || (!reset && (logsLoading.value || !hasMore.value))) return;
    const request = ++logRequest;
    const selected = account.value;
    const before = reset ? 0 : Math.min(...logs.value.map((log) => log.id));
    if (reset) {
      logs.value = [];
      hasMore.value = false;
    }
    logsError.value = "";
    logsLoading.value = !!selected;
    if (!selected) return;
    try {
      const result = await api.logs(selected, before);
      if (disposed || request !== logRequest) return;
      const existing = new Set(logs.value.map((log) => log.id));
      const older = result.logs.filter((log) => {
        if ((!reset && log.id >= before) || existing.has(log.id)) return false;
        existing.add(log.id);
        return true;
      });
      logs.value.push(...older);
      // Stop a non-advancing cursor instead of issuing the same request forever.
      hasMore.value = result.hasMore && older.length > 0;
    } catch (cause) {
      if (!disposed && request === logRequest) logsError.value = message(cause);
    } finally {
      if (!disposed && request === logRequest) logsLoading.value = false;
    }
  }

  function refresh() {
    void reload();
    void loadLogs(true);
  }
  watch(account, refresh, { immediate: true, flush: "sync" });
  onScopeDispose(() => {
    disposed = true;
    queueRequest++;
    logRequest++;
  });
  return {
    tasks,
    logs,
    loading,
    logsLoading,
    error,
    logsError,
    hasMore,
    reload,
    loadLogs,
    refresh,
  };
}
