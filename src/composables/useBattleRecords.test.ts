import assert from "node:assert/strict";
import { effectScope, nextTick } from "vue";
import { useBattleRecords } from "./useBattleRecords";
import type { BattleRecord } from "@/shared/types/battleRecord";
import type { ApiGameChar } from "@/shared/types/api";

const record = (account = "A"): BattleRecord => ({
  replay_hash: "a".repeat(64),
  account,
  stage_id: "stage",
  source_replay_hash: null,
  metadata: { name: "原名", description: "原描述" },
  published_at: null,
  created_at: 1,
  squad: [],
  stats: { adopter_count: 0, success_count: 0, total_count: 0 },
});
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
};
const settle = async () => {
  await nextTick();
  await Promise.resolve();
  await nextTick();
};
const fixture = () => {
  const lists: ReturnType<typeof deferred<BattleRecord[]>>[] = [];
  const boxes: ReturnType<typeof deferred<ApiGameChar[]>>[] = [];
  const writes: unknown[] = [];
  let failWrite = false;
  const api = {
    list: async () => {
      const d = deferred<BattleRecord[]>();
      lists.push(d);
      return d.promise;
    },
    box: async () => {
      const d = deferred<ApiGameChar[]>();
      boxes.push(d);
      return d.promise;
    },
    publish: async (hash: string) => {
      writes.push(hash);
    },
    unpublish: async (hash: string) => {
      writes.push(hash);
    },
    updateMetadata: async (...args: unknown[]) => {
      writes.push(args);
      if (failWrite) throw new Error("保存失败");
    },
  };
  const scope = effectScope();
  const state = scope.run(() => useBattleRecords(api))!;
  return {
    scope,
    state,
    lists,
    boxes,
    writes,
    fail: () => {
      failWrite = true;
    },
  };
};

describe("作业中心请求与编辑生命周期", () => {
  test("账号切换后旧列表和旧 Box 不回流；大厅账号不改变查询", async () => {
    const f = fixture();
    f.state.account.value = "A";
    f.state.account.value = "B";
    f.lists.at(-1)!.resolve([record("B")]);
    f.boxes.at(-1)!.resolve([]);
    await settle();
    f.lists[0].resolve([record("OLD")]);
    f.boxes[0].resolve([
      { charId: "old", level: 1, evolvePhase: 0, potentialRank: 0, skills: [] },
    ]);
    await settle();
    assert.equal(
      "account" in f.state.rows.value[0] && f.state.rows.value[0].account,
      "B",
    );
    assert.deepEqual(f.state.chars.value, []);
    f.state.tab.value = "published";
    const count = f.lists.length;
    f.state.account.value = "C";
    assert.equal(f.lists.length, count);
    f.scope.stop();
  });
  test("筛选变化重置页码且立即清空旧列表，失败可重试", async () => {
    const f = fixture();
    f.lists[0].resolve([record()]);
    await settle();
    f.state.page.value = 3;
    f.state.stage.value = "new";
    assert.equal(f.state.page.value, 1);
    assert.deepEqual(f.state.rows.value, []);
    f.lists.at(-1)!.reject(new Error("列表失败"));
    await settle();
    assert.equal(f.state.error.value, "列表失败");
    const retry = f.state.reload();
    f.lists.at(-1)!.resolve([]);
    await retry;
    assert.equal(f.state.error.value, "");
    f.scope.stop();
  });
  test("写入失败保留编辑和完整字段，不假报成功", async () => {
    const f = fixture();
    f.fail();
    f.state.edit(record());
    f.state.draft.value = { name: "新名", description: "原描述" };
    await f.state.save();
    assert.ok(f.state.editing.value);
    assert.equal(f.state.draft.value.name, "新名");
    assert.equal(f.state.actionError.value, "保存失败");
    assert.equal(f.state.notice.value, "");
    assert.deepEqual(f.writes[0], [
      "a".repeat(64),
      { name: "新名", description: "原描述" },
    ]);
    f.scope.stop();
  });
  test.each([false, true])("切换账号后迟到写入不提示、不刷新或关闭新编辑（失败=%s）", async (fail) => {
    const pending = deferred<void>();
    const scope = effectScope();
    let lists = 0;
    const state = scope.run(() => useBattleRecords({
      list: async () => { lists++; return []; }, box: async () => [],
      publish: () => pending.promise, unpublish: async () => {}, updateMetadata: async () => {},
    }))!;
    state.account.value = "A";
    const write = state.setPublished(record(), true);
    state.account.value = "B";
    const before = lists;
    if (fail) pending.reject(new Error("A发布失败")); else pending.resolve();
    await write;
    assert.equal(state.notice.value, "");
    assert.equal(state.actionError.value, "");
    assert.equal(state.editing.value, null);
    assert.equal(lists, before);
    assert.equal(state.busy.value, false);
    scope.stop();
  });
  test("子录像不可发布；卸载后迟到响应不回写", async () => {
    const f = fixture();
    await f.state.setPublished(
      { ...record(), source_replay_hash: "b".repeat(64) },
      true,
    );
    assert.equal(f.writes.length, 0);
    assert.match(f.state.actionError.value, /原始录像/);
    f.scope.stop();
    f.lists[0].resolve([record()]);
    await settle();
    assert.deepEqual(f.state.rows.value, []);
  });
});
