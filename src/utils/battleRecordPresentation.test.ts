import assert from "node:assert/strict";
import { describeRecordSkill, describeRecordEquipment } from "./battleRecordPresentation";
import type { BattleRecord } from "@/shared/types/battleRecord";
import type { ApiGameChar } from "@/shared/types/api";
const member = { char_id: "low", tmpl_id: "", level: 30, evolve_phase: 1, potential_rank: 0, skill_id: "skill_b", skill_level: 8, uniequip_id: "equip_1", uniequip_level: 2 };
const chars: ApiGameChar[] = [{ charId: "low", level: 30, evolvePhase: 1, potentialRank: 0, skills: [{ skillId: "skill_a", unlock: true, specializeLevel: 0 }, { skillId: "skill_b", unlock: true, specializeLevel: 1 }] }];
describe("录像编队玩家表达", () => {
  test("按目标形态技能顺序定位技能，专精不混作基础等级", () => {
    assert.equal(describeRecordSkill(member, chars), "二技能 · 7级＋专一");
    assert.equal(describeRecordSkill({ ...member, skill_level: 10 }, chars), "二技能 · 7级＋专三");
    assert.equal(describeRecordSkill({ ...member, skill_level: 6 }, chars), "二技能 · 6级");
    const form = { ...chars[0], currentTmpl: "other", templates: { form: { skills: [...chars[0].skills].reverse() } } };
    assert.equal(describeRecordSkill({ ...member, tmpl_id: "form" }, [form]), "一技能 · 7级＋专一");
  });
  test("缺少技能资料或形态资料时不猜序号，不显示内部 ID", () => {
    assert.equal(describeRecordSkill(member, null), "技能序号待确认 · 7级＋专一");
    assert.equal(describeRecordSkill({ ...member, tmpl_id: "missing" }, chars), "技能序号待确认 · 7级＋专一");
    assert.equal(describeRecordSkill({ ...member, skill_level: 0 }, chars), "二技能 · 等级待确认");
    assert.equal(describeRecordSkill({ ...member, skill_id: "" }, chars), "技能信息待确认");
  });
  test("模组和特殊形态没有名称资料时说明资料缺口，不输出内部标识", () => {
    assert.equal(describeRecordEquipment(member), "模组2级（名称待确认）");
    assert.equal(describeRecordEquipment({ ...member, tmpl_id: "form" }), "特殊形态（名称待确认） · 模组2级（名称待确认）");
    assert.equal(describeRecordEquipment({ ...member, uniequip_id: "", tmpl_id: "" } as NonNullable<BattleRecord["squad"]>[number]), "");
  });
});
