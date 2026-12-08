import { computed, onScopeDispose, ref, watch, type Ref } from "vue";
import type { BattleRecordsApi } from "@/services/battleRecords";
import { BATTLE_RECORD_PAGE_SIZE } from "@/services/battleRecords";
import { ADOPTION_STATE_LABELS, type BattleRecordAdoption } from "@/shared/types/battleRecord";

type AdoptionApi = Pick<BattleRecordsApi, "listAdoptions" | "adopt" | "cancelAdoption">;
const message = (error: unknown) => error instanceof Error ? error.message : "请求失败，请稍后重试";

export function useBattleRecordAdoptions(
  api: AdoptionApi,
  account: Readonly<Ref<string>>,
  admin: Readonly<Ref<boolean>>,
  active: Readonly<Ref<boolean>> = ref(true),
  owner: Readonly<Ref<string>> = ref(""),
) {
  const rows = ref<BattleRecordAdoption[]>([]), page = ref(1);
  const loading = ref(false), busy = ref(false), ready = ref(false);
  const error = ref(""), notice = ref("");
  const hasNext = computed(() => rows.value.length === BATTLE_RECORD_PAGE_SIZE && page.value < 1000000);
  const keys = new Map<string, string>();
  let epoch = 0, request = 0, disposed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const allowed = () => !disposed && admin.value && !!account.value && active.value;
  const stopPolling = () => { clearTimeout(timer); timer = undefined; };

  async function reload() {
    stopPolling();
    if (!allowed()) return;
    const generation = epoch, current = ++request;
    loading.value = true; error.value = "";
    try {
      const result = await api.listAdoptions(account.value, page.value);
      if (disposed || generation !== epoch || current !== request) return;
      rows.value = result; ready.value = true;
      if (rows.value.some((row) => ["queued", "pending_result"].includes(row.status)))
        timer = setTimeout(() => { void reload(); }, 5000);
    } catch (cause) {
      if (!disposed && generation === epoch && current === request) {
        error.value = message(cause); ready.value = false;
      }
    } finally {
      if (!disposed && generation === epoch && current === request) loading.value = false;
    }
  }

  async function submit(hash: string) {
    if (!allowed() || !ready.value || busy.value) return;
    const generation = epoch, target = account.value;
    const storageKey = `closure-adoption:${owner.value}:${target}:${hash}`;
    busy.value = true; error.value = ""; notice.value = "";
    try {
      // Persist before sending: an interrupted response must not create a new intent after refresh.
      let key = keys.get(storageKey);
      if (!key) {
        key = typeof sessionStorage !== "undefined" ? sessionStorage.getItem(storageKey) ?? undefined : undefined;
        key ??= globalThis.crypto.randomUUID();
        if (typeof sessionStorage !== "undefined") sessionStorage.setItem(storageKey, key);
        keys.set(storageKey, key);
      }
      const result = await api.adopt(hash, target, key);
      if (disposed || generation !== epoch) return;
      keys.delete(storageKey);
      if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(storageKey);
      notice.value = result.status === "queued"
        ? "采用请求已接收，正在排队；这不代表战斗成功。"
        : `该请求已有记录：${ADOPTION_STATE_LABELS[result.status]}`;
      if (page.value !== 1) page.value = 1;
      else await reload();
    } catch (cause) {
      if (!disposed && generation === epoch) error.value = message(cause);
    } finally {
      if (!disposed && generation === epoch) busy.value = false;
    }
  }

  async function cancel(row: BattleRecordAdoption) {
    if (!allowed() || !ready.value || busy.value || row.account !== account.value || row.status !== "queued") return;
    const generation = epoch;
    busy.value = true; error.value = ""; notice.value = "";
    try {
      await api.cancelAdoption(row.adoption_id, row.account);
      if (disposed || generation !== epoch) return;
      notice.value = "尚未领取的采用任务已取消";
      await reload();
    } catch (cause) {
      if (!disposed && generation === epoch) error.value = message(cause);
    } finally {
      if (!disposed && generation === epoch) busy.value = false;
    }
  }

  watch([account, admin, active, owner], () => {
    epoch++; request++; stopPolling();
    rows.value = []; ready.value = false; loading.value = false; busy.value = false;
    error.value = ""; notice.value = "";
    if (page.value !== 1) page.value = 1;
    else void reload();
  }, { immediate: true, flush: "sync" });
  watch(page, () => { rows.value = []; void reload(); }, { flush: "sync" });
  onScopeDispose(() => { disposed = true; epoch++; request++; stopPolling(); });
  return { rows, page, hasNext, loading, busy, ready, error, notice, reload, submit, cancel };
}
