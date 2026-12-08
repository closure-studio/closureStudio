import assert from "node:assert/strict";
import { effectScope, nextTick, ref } from "vue";
import { useBattleRecordRecommendations } from "./useBattleRecordRecommendations";
import type { BattleRecord, PublishedBattleRecord } from "@/shared/types/battleRecord";
import type { ApiGameChar } from "@/shared/types/api";

const record = (hash: string, at = 1, squad: BattleRecord["squad"] = []): PublishedBattleRecord => ({ replay_hash: hash.repeat(64), stage_id: "stage", published_at: at, metadata: {}, nickname: "Author", avatar: {}, squad, stats: { adopter_count: 0, success_count: 0, total_count: 0 } });
const member = { char_id: "low", tmpl_id: "", level: 1, evolve_phase: 0, potential_rank: 0, skill_id: "", skill_level: 0, uniequip_id: "", uniequip_level: 0 };
const setup = (scanPublished: (stage: string, cursor: string) => Promise<{ records: PublishedBattleRecord[]; next_cursor: string }>) => {
  const scope = effectScope(); const account = ref("A"); const stage = ref("stage");
  const chars = ref<ApiGameChar[] | null>([{ charId: "low", level: 1, evolvePhase: 0, potentialRank: 0, skills: [] }]);
  const state = scope.run(() => useBattleRecordRecommendations({ scanPublished }, account, stage, chars))!;
  return { scope, account, stage, chars, state };
};

const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

describe("跨页推荐生命周期", () => {
  test("初始条件齐备时自动查找，无需点击按钮", async () => {
    const calls: string[] = [];
    const f = setup(async (stage) => { calls.push(stage); return { records: [record("a")], next_cursor: "" }; });
    try {
      await settle();
      assert.deepEqual(calls, ["stage"]);
      assert.equal(f.state.complete.value, true);
      assert.equal(f.state.rows.value[0].replay_hash, "a".repeat(64));
    } finally { f.scope.stop(); }
  });
  test("等待账号关卡和练度齐备，同轮切换只查最终关卡", async () => {
    const calls: string[] = [];
    const scope = effectScope(); const account = ref(""); const stage = ref("");
    const chars = ref<ApiGameChar[] | null>(null);
    const state = scope.run(() => useBattleRecordRecommendations({ scanPublished: async (selected) => {
      calls.push(selected); return { records: [], next_cursor: "" };
    } }, account, stage, chars))!;
    try {
      await nextTick(); assert.deepEqual(calls, []);
      account.value = "A"; stage.value = "old";
      await settle(); assert.deepEqual(calls, []);
      chars.value = []; stage.value = "middle"; stage.value = "final";
      await settle(); assert.deepEqual(calls, ["final"]);
      assert.equal(state.complete.value, true);
      stage.value = ""; await settle();
      assert.equal(state.complete.value, false); assert.deepEqual(calls, ["final"]);
    } finally { scope.stop(); }
  });
  test("切关自动发起新查找，旧请求返回不能清除新加载状态或污染结果", async () => {
    const pending: Array<{ stage: string; finish: (value: { records: PublishedBattleRecord[]; next_cursor: string }) => void }> = [];
    const f = setup(async (stage) => new Promise((finish) => { pending.push({ stage, finish }); }));
    try {
      await nextTick(); assert.equal(pending.length, 1);
      f.stage.value = "new-stage";
      assert.equal(f.state.complete.value, false);
      await nextTick(); assert.deepEqual(pending.map((p) => p.stage), ["stage", "new-stage"]);
      pending[0].finish({ records: [record("a")], next_cursor: "" });
      await settle(); assert.equal(f.state.loading.value, true); assert.equal(f.state.rows.value.length, 0);
      pending[1].finish({ records: [{ ...record("b"), stage_id: "new-stage" }], next_cursor: "" });
      await settle(); assert.equal(f.state.complete.value, true);
      assert.deepEqual(f.state.rows.value.map((row) => row.stage_id), ["new-stage"]);
    } finally { f.scope.stop(); }
  });
  test("取消或失败后不自动重试，用户仍可手动重新查找", async () => {
    let finish!: (value: { records: PublishedBattleRecord[]; next_cursor: string }) => void;
    let calls = 0;
    const f = setup(async () => {
      calls++;
      if (calls === 1) return new Promise((resolve) => { finish = resolve; });
      if (calls === 2) throw new Error("服务不可用");
      return { records: [record("b")], next_cursor: "" };
    });
    try {
      await nextTick(); assert.equal(calls, 1);
      f.state.cancel(); finish({ records: [record("a")], next_cursor: "" });
      await settle(); assert.equal(calls, 1); assert.equal(f.state.rows.value.length, 0);
      await f.state.scan(); await settle(); assert.equal(calls, 2);
      assert.match(f.state.error.value, /服务不可用/);
      await f.state.scan(); assert.equal(calls, 3);
      assert.equal(f.state.rows.value[0].replay_hash, "b".repeat(64));
    } finally { f.scope.stop(); }
  });
  test("跨页去重后满足优先、未知其次、不足最后，不只排当前页", async () => {
    const calls: string[] = [];
    const f = setup(async (_stage, cursor) => { calls.push(cursor); return cursor ? { records: [record("b"), record("c", 1, [member]), record("d", 1, [{ ...member, char_id: "missing" }])], next_cursor: "" } : { records: [record("a", 5), record("b")], next_cursor: "next" }; });
    await settle(); assert.equal(f.state.complete.value, true); assert.deepEqual(calls, ["", "next"]);
    assert.deepEqual(f.state.rows.value.map((v) => v.replay_hash[0]), ["c", "a", "b", "d"]);
    assert.equal(f.state.scanned.value, 4); f.scope.stop();
  });
  test("失败不把部分扫描说成完整；可从头重试且检测重复游标", async () => {
    let fail = true;
    const f = setup(async (_stage, cursor) => {
      if (!cursor) return { records: [record("a")], next_cursor: "repeat" };
      if (fail) throw new Error("读取失败");
      return { records: [record("b")], next_cursor: "repeat" };
    });
    await settle(); assert.equal(f.state.complete.value, false); assert.equal(f.state.rows.value.length, 0); assert.match(f.state.error.value, /读取失败/);
    fail = false; await f.state.scan(); assert.match(f.state.error.value, /重复|游标/); assert.equal(f.state.complete.value, false); f.scope.stop();
  });
  test("取消、账号/Box切换及卸载后迟到响应不覆盖", async () => {
    for (const kind of ["cancel", "account", "chars", "dispose"]) {
      let finish!: (value: { records: PublishedBattleRecord[]; next_cursor: string }) => void;
      const f = setup(async () => new Promise((resolve) => { finish = resolve; }));
      try {
        await nextTick();
        if (kind === "cancel") f.state.cancel();
        if (kind === "account") f.account.value = "B";
        if (kind === "chars") f.chars.value = [];
        if (kind === "dispose") f.scope.stop();
        assert.equal(f.state.loading.value, false);
        f.scope.stop();
        finish({ records: [record("a")], next_cursor: "" }); await settle();
        assert.equal(f.state.rows.value.length, 0); assert.equal(f.state.complete.value, false);
      } finally { f.scope.stop(); }
    }
  });
});
