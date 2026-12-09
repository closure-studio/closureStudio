import { computed, onScopeDispose, ref, watch } from "vue";
import type { ApiGameChar } from "@/shared/types/api";
import type {
  BattleRecord,
  BattleRecordMetadata,
  BattleRecordTab,
  OwnBattleRecord,
} from "@/shared/types/battleRecord";
import type { BattleRecordsApi } from "@/services/battleRecords";
import { BATTLE_RECORD_PAGE_SIZE } from "@/services/battleRecords";

type RecordsApi = Pick<
  BattleRecordsApi,
  "list" | "box" | "publish" | "unpublish" | "updateMetadata" | "adopt"
>;
const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "请求失败，请稍后重试";

export function useBattleRecords(
  api: RecordsApi,
  initialTab: BattleRecordTab = "mine",
) {
  const tab = ref<BattleRecordTab>(initialTab);
  const account = ref("");
  const stage = ref("");
  const page = ref(1);
  const rows = ref<BattleRecord[]>([]);
  const loading = ref(false);
  const error = ref("");
  const chars = ref<ApiGameChar[] | null>(null);
  const boxLoading = ref(false);
  const boxError = ref("");
  const busy = ref(false);
  const actionError = ref("");
  const notice = ref("");
  const editing = ref<OwnBattleRecord | null>(null);
  const draft = ref<BattleRecordMetadata>({ name: "", description: "" });
  const queryAccount = computed(() =>
    tab.value === "mine" ? account.value : "",
  );
  const hasNext = computed(
    () => rows.value.length === BATTLE_RECORD_PAGE_SIZE && page.value < 1000000,
  );
  let listRequest = 0;
  let boxRequest = 0;
  let disposed = false;
  let context = 0;
  let mutation = 0;
  watch(
    [tab, account, stage, page],
    () => {
      context++;
      notice.value = "";
      actionError.value = "";
      editing.value = null;
    },
    { flush: "sync" },
  );

  async function reload() {
    const request = ++listRequest;
    rows.value = [];
    error.value = "";
    loading.value = true;
    try {
      const result = await api.list(tab.value, {
        page: page.value,
        account: queryAccount.value,
        stage: stage.value,
      });
      if (!disposed && request === listRequest) rows.value = result;
    } catch (cause) {
      if (!disposed && request === listRequest)
        error.value = errorMessage(cause);
    } finally {
      if (!disposed && request === listRequest) loading.value = false;
    }
  }

  async function reloadBox() {
    const request = ++boxRequest;
    chars.value = null;
    boxError.value = "";
    boxLoading.value = false;
    if (!account.value) return;
    const selected = account.value;
    boxLoading.value = true;
    try {
      const result = await api.box(selected);
      if (!disposed && request === boxRequest) chars.value = result;
    } catch (cause) {
      if (!disposed && request === boxRequest)
        boxError.value = errorMessage(cause);
    } finally {
      if (!disposed && request === boxRequest) boxLoading.value = false;
    }
  }

  watch(
    [tab, queryAccount, stage, page],
    (value, previous) => {
      if (
        previous &&
        value.slice(0, 3).some((item, index) => item !== previous[index]) &&
        page.value !== 1
      ) {
        page.value = 1;
        return;
      }
      void reload();
    },
    { immediate: true, flush: "sync" },
  );
  watch(
    account,
    () => {
      void reloadBox();
    },
    { immediate: true, flush: "sync" },
  );

  function edit(record: BattleRecord) {
    if (busy.value || !("account" in record)) return;
    editing.value = record;
    draft.value = {
      name: record.metadata.name ?? "",
      description: record.metadata.description ?? "",
    };
    actionError.value = "";
  }

  async function mutate(
    operation: () => Promise<unknown>,
    message: string | (() => string),
    closeEditor = false,
  ) {
    if (busy.value || disposed) return;
    const current = context;
    const id = ++mutation;
    busy.value = true;
    actionError.value = "";
    notice.value = "";
    try {
      await operation();
      if (disposed || current !== context) return;
      notice.value = typeof message === "function" ? message() : message;
      if (closeEditor) editing.value = null;
      await reload();
    } catch (cause) {
      if (!disposed && current === context)
        actionError.value = errorMessage(cause);
    } finally {
      if (!disposed && id === mutation) busy.value = false;
    }
  }

  async function save() {
    const record = editing.value;
    if (!record) return;
    const metadata = { ...draft.value };
    await mutate(
      () => api.updateMetadata(record.replay_hash, metadata),
      "名称与描述已保存",
      true,
    );
  }

  async function setPublished(record: BattleRecord, published: boolean) {
    if (!("account" in record)) return;
    if (published && record.source_replay_hash !== null) {
      actionError.value = "只有原始录像可以发布";
      return;
    }
    await mutate(
      () =>
        published
          ? api.publish(record.replay_hash)
          : api.unpublish(record.replay_hash),
      published ? "录像已发布" : "录像已撤回；原录像和已有采用不受影响",
    );
  }

  async function adopt(record: BattleRecord) {
    if (!account.value) {
      actionError.value = "请先选择自有托管账号";
      return;
    }
    let appended = false;
    await mutate(
      async () => {
        appended = await api.adopt(
          record.replay_hash,
          account.value,
          record.stage_id,
        );
      },
      () =>
        appended
          ? "已加入账号任务队列，尚未确认游戏执行结果"
          : "该录像已在账号任务队列中，本次未重复添加；不代表执行成功",
    );
  }

  onScopeDispose(() => {
    disposed = true;
    listRequest++;
    boxRequest++;
  });
  return {
    tab,
    account,
    stage,
    page,
    rows,
    loading,
    error,
    chars,
    boxLoading,
    boxError,
    busy,
    actionError,
    notice,
    editing,
    draft,
    hasNext,
    reload,
    reloadBox,
    edit,
    save,
    setPublished,
    adopt,
  };
}
