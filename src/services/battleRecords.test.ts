import assert from "node:assert/strict";
import { BattleRecordsApi } from "./battleRecords";
import type { ApiGameDetail } from "@/shared/types/api";
import { ADOPTION_REASON_LABELS } from "@/shared/types/battleRecord";

const hash = "a".repeat(64);
const record = {
  replay_hash: hash,
  account: "G123",
  stage_id: "main_01-07",
  source_replay_hash: null,
  metadata: {},
  published_at: null,
  created_at: 1,
  squad: null,
  stats: { adopter_count: 0, success_count: 0, total_count: 0 },
};
const makeClient = () => {
  const calls: unknown[][] = [];
  let response: unknown = { code: 1, data: [record], message: "ok" };
  const client = {
    async get<T>(url: string) {
      calls.push(["get", url]);
      return response as { code: number; data: T; message: string };
    },
    async post<T>(url: string, data?: unknown) {
      calls.push(["post", url, data]);
      return response as { code: number; data: T; message: string };
    },
    async fetchGameDetails() {
      return response as { code: number; data: ApiGameDetail; message: string };
    },
  };
  return {
    api: new BattleRecordsApi(client),
    calls,
    respond: (value: unknown) => {
      response = value;
    },
  };
};

describe("采用安全契约", () => {
  test.each([
    ["precondition_failed", "执行前检查未通过"],
    ["stage_not_three_star", "目标关卡尚未三星"],
    ["roster_mismatch", "当前编队无法适配来源录像"],
    ["not_three_star", "战斗未达到三星"],
    ["replay_save_unconfirmed", "游戏已结算，但新代理尚未确认"],
    ["replay_persist_failed", "游戏已结算，但录像结果保存失败"],
  ])("采用失败原因 %s 显示可理解的反馈", (reason, label) => {
    assert.equal(ADOPTION_REASON_LABELS[reason], label);
  });
  const adoption = {
    adoption_id: "server-id", request_id: "request-id", account: "A",
    stage_id: "stage", replay_hash: hash, status: "queued", game_settled: false,
    created_at: 1, updated_at: 1,
  };
  const capability = "battle-record-adoption-v1";
  test("采用必须保留请求身份，结果不能当成战斗成功", async () => {
    const f = makeClient();
    assert.equal(typeof f.api.adopt, "function");
    f.respond({ code: 1, data: { capability, adoption } });
    const result = await f.api.adopt(hash, "A", "request-id");
    assert.equal(result.status, "queued");
    assert.deepEqual(f.calls[0], ["post", `/battleRecords/${hash}/adopt`, { account: "A", request_id: "request-id" }]);
  });
  test("旧后端、未知状态、损坏记录一律不视为可安全采用", async () => {
    const f = makeClient();
    assert.equal(typeof f.api.listAdoptions, "function");
    for (const data of [[], { adoptions: [adoption] }, { capability, adoptions: [{ ...adoption, status: "running_forever" }] }, { capability, adoptions: [{ ...adoption, game_settled: "yes" }] }]) {
      f.respond({ code: 1, data });
      await assert.rejects(f.api.listAdoptions("A", 1));
    }
    f.respond({ code: 1, data: { capability, adoptions: [adoption] } });
    assert.deepEqual(await f.api.listAdoptions("A", 1), [adoption]);
  });
  test("拒绝无账号和无幂等标识的采用；取消沿专门入口", async () => {
    const f = makeClient();
    assert.equal(typeof f.api.adopt, "function");
    await assert.rejects(f.api.adopt(hash, "", "request-id"));
    await assert.rejects(f.api.adopt(hash, "A", ""));
    assert.equal(f.calls.length, 0);
    f.respond({ code: 1, data: { capability } });
    await f.api.cancelAdoption("server-id", "A");
    assert.deepEqual(f.calls[0], ["post", "/battleRecordAdoptions/server-id/cancel", { account: "A" }]);
    f.respond({ code: 0, data: { capability, reason: "adoption_not_queued" }, message: "adoption_not_queued" });
    await assert.rejects(f.api.cancelAdoption("server-id", "A"), /领取|取消/);
  });
});

describe("作业中心 API 契约", () => {
  test("稳定扫描要求能力标识，编码游标并拒绝旧后端与畸形候选", async () => {
    const f = makeClient();
    const published = { ...record, published_at: 3, nickname: "作者", avatar: {} };
    f.respond({ code: 1, data: { capability: "battle-record-discovery-v1", records: [published], next_cursor: "next" } });
    assert.equal((await f.api.scanPublished("stage &one", "cursor+/=")).next_cursor, "next");
    const url = new URL(String(f.calls[0][1]), "https://local.test");
    assert.equal(url.searchParams.get("cursor"), "cursor+/=");
    assert.equal(url.searchParams.get("stage_id"), "stage &one");
    for (const data of [[], { records: [published], next_cursor: "" }, { capability: "battle-record-discovery-v1", records: [{}], next_cursor: "" }]) {
      f.respond({ code: 1, data }); await assert.rejects(f.api.scanPublished("stage", ""));
    }
  });
  test("贡献榜只接受有序正贡献与白名单展示字段", async () => {
    const f = makeClient(); const author = { rank: 1, nickname: "作者", avatar: {}, original_count: 2 };
    f.respond({ code: 1, data: [author] }); assert.deepEqual(await f.api.contributors(1), [author]);
    for (const data of [[{ ...author, original_count: -1 }], [{ ...author, rank: 0 }], [{}], null]) {
      f.respond({ code: 1, data }); await assert.rejects(f.api.contributors(1));
    }
  });
  test("分页编码账号/关卡，大厅不发送 account", async () => {
    const { api, calls } = makeClient();
    await api.list("mine", { page: 2, account: "A &B", stage: "main/a" });
    const mine = new URL(String(calls[0][1]), "https://local.test");
    assert.equal(mine.searchParams.get("account"), "A &B");
    assert.equal(mine.searchParams.get("stage_id"), "main/a");
    assert.equal(mine.searchParams.get("page"), "2");
    assert.equal(mine.searchParams.get("limit"), "20");
    const f = makeClient();
    f.respond({
      code: 1,
      data: [{ ...record, published_at: 1, nickname: "作者", avatar: {} }],
      message: "ok",
    });
    await f.api.list("published", { page: 1, account: "G123", stage: "" });
    assert.equal(
      new URL(String(f.calls[0][1]), "https://local.test").searchParams.has(
        "account",
      ),
      false,
    );
  });
  test("HTTP 成功而业务失败时抛出后端信息", async () => {
    const { api, respond } = makeClient();
    respond({ code: 0, data: null, message: "权限不足" });
    await assert.rejects(api.list("mine", { page: 1 }), /权限不足/);
    await assert.rejects(api.publish(hash), /权限不足/);
  });
  test("非数组、畸形编队和错误所有权响应拒绝显示", async () => {
    const { api, respond } = makeClient();
    for (const data of [
      null,
      {},
      [{ ...record, squad: [{}] }],
      [{ ...record, account: undefined }],
    ]) {
      respond({ code: 1, data, message: "ok" });
      await assert.rejects(api.list("mine", { page: 1 }), /格式/);
    }
  });
  test("元数据完整替换，允许清空且按 Unicode 码点校验长度", async () => {
    const { api, calls } = makeClient();
    await api.updateMetadata(hash, { name: " 名称 ", description: "" });
    assert.deepEqual(calls[0], [
      "post",
      `/battleRecords/${hash}/metadata`,
      { name: "名称", description: "" },
    ]);
    await api.updateMetadata(hash, { name: "😀".repeat(30), description: "" });
    await assert.rejects(
      api.updateMetadata(hash, { name: "😀".repeat(31), description: "" }),
      /30/,
    );
    await assert.rejects(
      api.updateMetadata(hash, { name: "", description: "x\0" }),
      /无效/,
    );
  });
  test("Box 使用完整 chars；缺失、业务失败及畸形技能必须报错", async () => {
    const { api, respond } = makeClient();
    const low = {
      charId: "low",
      level: 1,
      evolvePhase: 0,
      potentialRank: 0,
      skills: [],
    };
    respond({ code: 1, data: { troop: { chars: { 1: low } } }, message: "ok" });
    assert.deepEqual(await api.box("A"), [low]);
    for (const data of [
      {},
      { troop: { chars: null } },
      { troop: { chars: { 1: { ...low, skills: [{}] } } } },
    ]) {
      respond({ code: 1, data, message: "ok" });
      await assert.rejects(api.box("A"), /信息/);
    }
    respond({ code: 0, data: null, message: "账号不可用" });
    await assert.rejects(api.box("A"), /账号不可用/);
  });
  test("非法 hash、页码不发请求；发布撤回使用独立接口", async () => {
    const { api, calls } = makeClient();
    await assert.rejects(api.publish("bad"), /标识/);
    await assert.rejects(api.list("mine", { page: 0 }), /页码/);
    assert.equal(calls.length, 0);
    await api.publish(hash);
    await api.unpublish(hash);
    assert.deepEqual(
      calls.map((v) => v[1]),
      [`/battleRecords/${hash}/publish`, `/battleRecords/${hash}/unpublish`],
    );
  });
});
