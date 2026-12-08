import { computed, effectScope, nextTick, ref } from "vue";
import { webcrypto } from "node:crypto";
Object.defineProperty(globalThis, "crypto", { configurable: true, value: webcrypto });
import { useBattleRecordAdoptions } from "./useBattleRecordAdoptions";
import type { BattleRecordAdoption } from "@/shared/types/battleRecord";

const hash = "a".repeat(64);
const row = (account = "A", status: BattleRecordAdoption["status"] = "queued"): BattleRecordAdoption => ({
  adoption_id: "id", request_id: "key", account, stage_id: "stage", replay_hash: hash,
  status, game_settled: false, created_at: 1, updated_at: 1,
});
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((yes) => { resolve = yes; });
  return { promise, resolve };
};
const settle = async () => { await nextTick(); await Promise.resolve(); await nextTick(); };
function fixture() {
  const account = ref("A"), admin = ref(true), active = ref(true);
  const listAdoptions = jest.fn<Promise<BattleRecordAdoption[]>, [string, number]>().mockResolvedValue([]);
  const adopt = jest.fn<Promise<BattleRecordAdoption>, [string, string, string]>().mockResolvedValue(row());
  const cancelAdoption = jest.fn<Promise<void>, [string, string]>().mockResolvedValue(undefined);
  const scope = effectScope();
  const state = scope.run(() => useBattleRecordAdoptions({ listAdoptions, adopt, cancelAdoption }, account, computed(() => admin.value), active))!;
  return { scope, state, account, admin, active, listAdoptions, adopt, cancelAdoption };
}
afterEach(() => jest.useRealTimers());
describe("采用生命周期与防重", () => {
  test("普通用户不查询采用记录，未确认后端能力不发起采用", async () => {
    const f = fixture();
    expect(f.state.ready.value).toBe(false);
    await f.state.submit(hash);
    expect(f.adopt).not.toHaveBeenCalled();
    await settle();
    f.admin.value = false;
    expect(f.state.ready.value).toBe(false);
    expect(f.state.rows.value).toEqual([]);
    const count = f.listAdoptions.mock.calls.length;
    f.account.value = "B";
    await settle();
    expect(f.listAdoptions).toHaveBeenCalledTimes(count);
    f.scope.stop();
  });
  test("网络失败及关闭确认后重开沿用同一个请求，成功才结束该身份", async () => {
    const f = fixture(); await settle();
    f.adopt.mockRejectedValueOnce(new Error("网络中断"));
    await f.state.submit(hash);
    const key = f.adopt.mock.calls[0][2];
    expect(f.state.error.value).toBe("网络中断");
    expect(f.state.notice.value).toBe("");
    await f.state.submit(hash);
    expect(f.adopt.mock.calls[1][2]).toBe(key);
    expect(f.state.notice.value).toMatch(/排队|接收/);
    expect(f.state.notice.value).not.toMatch(/采用成功/);
    f.scope.stop();
  });
  test("切账号丢弃旧响应，权限撤销与卸载不回写", async () => {
    const f = fixture(); await settle();
    const old = deferred<BattleRecordAdoption[]>();
    f.listAdoptions.mockReturnValueOnce(old.promise);
    const reload = f.state.reload();
    f.account.value = "B"; await settle();
    old.resolve([row("A")]); await reload;
    expect(f.state.rows.value).toEqual([]);
    const mutation = deferred<BattleRecordAdoption>();
    f.adopt.mockReturnValueOnce(mutation.promise);
    const submit = f.state.submit(hash);
    f.admin.value = false; f.scope.stop();
    mutation.resolve(row("B")); await submit;
    expect(f.state.notice.value).toBe("");
    expect(f.state.rows.value).toEqual([]);
  });
  test("仅待执行可取消，后台及卸载停止轮询，终态无轮询", async () => {
    jest.useFakeTimers();
    const f = fixture(); await settle();
    await f.state.cancel(row("A", "pending_result"));
    expect(f.cancelAdoption).not.toHaveBeenCalled();
    f.listAdoptions.mockResolvedValue([row()]);
    await f.state.reload();
    f.active.value = false; await settle();
    const before = f.listAdoptions.mock.calls.length;
    await jest.advanceTimersByTimeAsync(15000);
    expect(f.listAdoptions).toHaveBeenCalledTimes(before);
    f.active.value = true; await settle();
    f.listAdoptions.mockResolvedValue([row("A", "succeeded")]);
    await f.state.reload();
    const terminal = f.listAdoptions.mock.calls.length;
    await jest.advanceTimersByTimeAsync(15000);
    expect(f.listAdoptions).toHaveBeenCalledTimes(terminal);
    f.scope.stop();
    expect(jest.getTimerCount()).toBe(0);
  });
  test("重复点击只提交一次，失败刷新不能清空已确认请求的提示", async () => {
    const f = fixture(); await settle();
    const pending = deferred<BattleRecordAdoption>(); f.adopt.mockReturnValueOnce(pending.promise);
    const first = f.state.submit(hash); await f.state.submit(hash);
    expect(f.adopt).toHaveBeenCalledTimes(1);
    f.listAdoptions.mockRejectedValueOnce(new Error("结果暂不可读"));
    pending.resolve(row()); await first;
    expect(f.state.notice.value).toMatch(/排队|接收/);
    expect(f.state.error.value).toMatch(/结果暂不可读/);
    f.scope.stop();
  });
});
