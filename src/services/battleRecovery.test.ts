import assert from "node:assert/strict";
import { BattleRecordsApi } from "./battleRecords";
import type { ApiGameDetail } from "@/shared/types/api";

test("恢复能力默认关闭，拒绝旧后端及无效投影，不将请求成功当作战成功", async () => {
  let data: unknown = { capability: "battle-recovery-v1", enabled: false, recoveries: [] };
  const calls: unknown[] = [];
  const response = <T>() => Promise.resolve({ code: 1, data: data as T, message: "ok" });
  const api = new BattleRecordsApi({ get: <T>(url: string) => { calls.push(url); return response<T>(); }, post: <T>(url: string, body?: unknown) => { calls.push([url, body]); return response<T>(); }, fetchGameDetails: () => response<ApiGameDetail>() });
  assert.deepEqual(await api.recovery("A"), { enabled: false, recoveries: [] });
  data = { capability: "battle-record-adoption-v1", enabled: true };
  await assert.rejects(api.recovery("A"), /后端/);
  data = { capability: "battle-recovery-v1", enabled: true, recoveries: [{ id: "r", stage_id: "s", replay_hash: "a".repeat(64), reason: "no_suitable_source", created_at: 1, status: "stopped", actor_uuid: "private" }] };
  const value = await api.recovery("A");
  assert.equal("actor_uuid" in value.recoveries[0], false);
  data = { capability: "battle-recovery-v1", enabled: true };
  assert.equal(await api.setRecovery("A", true), true);
  assert.deepEqual(calls.at(-1), ["/battleRecordRecovery/", { account: "A", enabled: true }]);
  data = { capability: "battle-recovery-v1", enabled: "true", recoveries: [] };
  await assert.rejects(api.recovery("A"), /格式/);
  await assert.rejects(api.setRecovery("", true), /账号/);
});
