import { onScopeDispose, ref, watch, type Ref } from "vue";
import type { BattleRecordsApi } from "@/services/battleRecords";
import type { BattleRecoveryRecord } from "@/shared/types/battleRecord";

export function useBattleRecovery(api: Pick<BattleRecordsApi, "recovery" | "setRecovery">, account: Readonly<Ref<string>>, allowed: Readonly<Ref<boolean>>) {
  const enabled = ref(false), ready = ref(false), loading = ref(false), busy = ref(false);
  const error = ref(""), notice = ref(""), rows = ref<BattleRecoveryRecord[]>([]);
  let epoch = 0, request = 0, disposed = false;
  const canUse = () => !disposed && allowed.value && !!account.value;
  const message = (cause: unknown) => cause instanceof Error ? cause.message : "换源设置请求失败";
  async function reload() {
    if (!canUse() || busy.value) return;
    const generation = epoch, id = ++request;
    loading.value = true; error.value = ""; ready.value = false;
    try {
      const result = await api.recovery(account.value);
      if (disposed || generation !== epoch || id !== request) return;
      enabled.value = result.enabled; rows.value = result.recoveries; ready.value = true;
    } catch (cause) {
      if (!disposed && generation === epoch && id === request) error.value = message(cause);
    } finally {
      if (!disposed && generation === epoch && id === request) loading.value = false;
    }
  }
  async function setEnabled(value: boolean) {
    if (!canUse() || !ready.value || busy.value || loading.value) return;
    const generation = epoch;
    busy.value = true; error.value = ""; notice.value = "";
    try {
      const result = await api.setRecovery(account.value, value);
      if (disposed || generation !== epoch) return;
      enabled.value = result;
      notice.value = result ? "自动换源已开启" : "自动换源已关闭，已开始的作战会继续。";
    } catch (cause) {
      if (!disposed && generation === epoch) { error.value = `${message(cause)}；请刷新设置核对。`; ready.value = false; }
    } finally {
      if (!disposed && generation === epoch) busy.value = false;
    }
  }
  watch([account, allowed], () => {
    epoch++; request++; enabled.value = false; ready.value = false; loading.value = false; busy.value = false;
    error.value = ""; notice.value = ""; rows.value = [];
    void reload();
  }, { immediate: true, flush: "sync" });
  onScopeDispose(() => { disposed = true; epoch++; request++; });
  return { enabled, ready, loading, busy, error, notice, rows, reload, setEnabled };
}
