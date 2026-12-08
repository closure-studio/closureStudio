import assert from "node:assert/strict";
import { compareBattleRecord } from "./battleRecordCompatibility";
import type { BattleRecordMember } from "@/shared/types/battleRecord";
import type { ApiGameChar } from "@/shared/types/api";

const member = (
  patch: Partial<BattleRecordMember> = {},
): BattleRecordMember => ({
  char_id: "char_low",
  tmpl_id: "",
  level: 30,
  evolve_phase: 1,
  potential_rank: 1,
  skill_id: "skill_1",
  skill_level: 8,
  uniequip_id: "equip_1",
  uniequip_level: 1,
  ...patch,
});
const owned = (patch: Partial<ApiGameChar> = {}): ApiGameChar => ({
  charId: "char_low",
  level: 50,
  evolvePhase: 1,
  potentialRank: 3,
  skills: [{ skillId: "skill_1", unlock: true, specializeLevel: 2 }],
  ...patch,
});

describe("录像 Box 初筛", () => {
  test("完整基础技能与模组满足时进入静态满足档", () => {
    const box = owned({ mainSkillLvl: 7, modules: { equip_1: { locked: false, level: 1 } } });
    assert.equal(compareBattleRecord([member()], [box]).status, "compatible");
    assert.equal(compareBattleRecord([member({ skill_level: 7 })], [owned({ mainSkillLvl: 3, modules: box.modules })]).status, "insufficient");
    assert.equal(compareBattleRecord([member()], [owned({ mainSkillLvl: 7, modules: {} })]).status, "insufficient");
    assert.equal(compareBattleRecord([member()], [owned({ mainSkillLvl: 7, modules: { equip_1: { locked: true, level: 3 } } })]).status, "insufficient");
  });
  test("跨模板只使用来源模板技能和模组，不回退到当前模板", () => {
    const box = owned({ mainSkillLvl: 7, currentTmpl: "other", skills: [], modules: {}, templates: {
      source: { skills: [{ skillId: "skill_1", unlock: true, specializeLevel: 3 }], modules: { equip_1: { locked: false, level: 3 } } },
    } });
    assert.equal(compareBattleRecord([member({ tmpl_id: "source" })], [box]).status, "compatible");
    assert.equal(compareBattleRecord([member({ tmpl_id: "locked" })], [box]).status, "insufficient");
    assert.equal(compareBattleRecord([member({ tmpl_id: "source" })], [owned({ templates: { source: null } })]).status, "unknown");
  });
  test("无技能模组要求的低星干员可满足；非法可选字段不冒充满足", () => {
    assert.equal(compareBattleRecord([member({ skill_id: "", uniequip_id: "" })], [owned()]).status, "compatible");
    const result = compareBattleRecord([member()], [owned({ mainSkillLvl: -1, modules: { equip_1: null } })]);
    assert.equal(result.status, "unknown");
    assert.ok(result.unknowns.length >= 2);
  });
  test("使用所有星级角色，满足可见属性仍保留基础技能与模组未知", () => {
    const result = compareBattleRecord([member()], [owned()]);
    assert.equal(result.status, "unknown");
    assert.equal(result.shortages.length, 0);
    assert.ok(result.unknowns.some((v) => v.includes("基础技能")));
    assert.ok(result.unknowns.some((v) => v.includes("模组")));
  });
  test("缺干员、精英、等级、潜能与专精不足分别列出", () => {
    assert.equal(compareBattleRecord([member()], []).status, "insufficient");
    const result = compareBattleRecord(
      [member()],
      [
        owned({
          level: 1,
          potentialRank: 0,
          skills: [{ skillId: "skill_1", unlock: true, specializeLevel: 0 }],
        }),
      ],
    );
    assert.equal(result.shortages.length, 3);
    assert.equal(
      compareBattleRecord([member()], [owned({ evolvePhase: 0 })]).status,
      "insufficient",
    );
  });
  test("非当前模板无法断言技能未解锁", () => {
    const result = compareBattleRecord(
      [member({ tmpl_id: "other" })],
      [owned({ skills: [] })],
    );
    assert.equal(result.status, "unknown");
    assert.equal(result.shortages.length, 0);
    assert.ok(result.unknowns.some((v) => v.includes("模板")));
  });
  test("来源未指定模板而账号处于其他模板时，不使用当前模板技能判定", () => {
    const result = compareBattleRecord(
      [member({ tmpl_id: "" })],
      [owned({ currentTmpl: "other", skills: [] })],
    );
    assert.equal(result.status, "unknown");
    assert.equal(result.shortages.length, 0);
  });
  test("当前模板缺技能或未解锁是已知不足", () => {
    assert.equal(
      compareBattleRecord([member()], [owned({ skills: [] })]).status,
      "insufficient",
    );
    assert.equal(
      compareBattleRecord(
        [member()],
        [
          owned({
            skills: [{ skillId: "skill_1", unlock: false, specializeLevel: 3 }],
          }),
        ],
      ).status,
      "insufficient",
    );
  });
  test("无 Box、空编队和解析失败不判匹配", () => {
    assert.equal(compareBattleRecord([member()], null).status, "unknown");
    assert.equal(compareBattleRecord([], [owned()]).status, "unknown");
    assert.equal(compareBattleRecord(null, [owned()]).status, "unknown");
  });
  test("更高精英阶段不直接比较重置后的等级", () => {
    assert.equal(
      compareBattleRecord([member()], [owned({ evolvePhase: 2, level: 1 })])
        .shortages.length,
      0,
    );
  });
});
