import type { ApiGameChar } from "@/shared/types/api";
import type { BattleRecordMember } from "@/shared/types/battleRecord";
import {
  compareBattleRecord,
  isShortage,
  matchesRecordForm,
} from "./battleRecordCompatibility";

const member: BattleRecordMember = {
  char_id: "char_002_amiya",
  tmpl_id: "",
  evolve_phase: 2,
  level: 60,
  potential_rank: 2,
  skill_id: "sk1",
  skill_level: 8,
  uniequip_id: "",
  uniequip_level: 0,
};
const skill = { skillId: member.skill_id, unlock: true, specializeLevel: 1 };
const own: ApiGameChar = {
  charId: member.char_id,
  evolvePhase: 2,
  level: 60,
  potentialRank: 2,
  skills: [skill],
};
const alternate = "char_1001_amiya2";

test.each([
  [undefined, "", true],
  [undefined, member.char_id, true],
  [undefined, alternate, false],
  [alternate, "", false],
  [alternate, member.char_id, false],
  [alternate, alternate, true],
] as const)(
  "当前形态 %p 与录像形态 %p 匹配为 %p",
  (currentTmpl, tmpl_id, matches) => {
    const record = { ...member, tmpl_id };
    const char = { ...own, currentTmpl, skills: [] };
    expect(matchesRecordForm(record, char)).toBe(matches);
    expect(compareBattleRecord([record], [char]).members).toEqual([
      matches
        ? {
            member: record,
            status: "short",
            dimensions: ["技能"],
            unknowns: [],
          }
        : { member: record, status: "unknown", unknowns: ["形态"] },
    ]);
  },
);

test.each([
  [7, 0, { status: "unknown", unknowns: ["技能等级"] }],
  [8, 0, { status: "short", dimensions: ["专精"], unknowns: [] }],
  [8, 1, { status: "ok", unknowns: [] }],
  [10, 2, { status: "short", dimensions: ["专精"], unknowns: [] }],
  [10, 3, { status: "ok", unknowns: [] }],
] as const)(
  "技能等级 %i 与专精 %i 的比对",
  (skill_level, specializeLevel, expected) => {
    const record = { ...member, skill_level };
    const result = compareBattleRecord(
      [record],
      [{ ...own, skills: [{ ...skill, specializeLevel }] }],
    );
    const short = expected.status === "short";
    expect(result).toEqual({
      status: short ? "insufficient" : "unknown",
      members: [{ member: record, ...expected }],
    });
    expect(isShortage(result.members[0])).toBe(short);
  },
);

test("缺少干员与技能未解锁均为不足，保留队员顺序", () => {
  const missing = { ...member, char_id: "char_003_kalts" };
  const result = compareBattleRecord(
    [member, missing],
    [{ ...own, skills: [{ ...skill, unlock: false }] }],
  );
  expect(result).toEqual({
    status: "insufficient",
    members: [
      { member, status: "short", dimensions: ["技能"], unknowns: [] },
      { member: missing, status: "missing", unknowns: [] },
    ],
  });
  expect(result.members.map(isShortage)).toEqual([true, true]);
});

test("等级不足时同时保留模组待确认标记", () => {
  const equipped = { ...member, uniequip_id: "equip", uniequip_level: 2 };
  expect(compareBattleRecord([equipped], [{ ...own, level: 59 }])).toEqual({
    status: "insufficient",
    members: [
      {
        member: equipped,
        status: "short",
        dimensions: ["等级"],
        unknowns: ["模组"],
      },
    ],
  });
});

const noSkill = { ...member, char_id: "char_003_kalts", skill_id: "" };
test("无干员列表时保留所有队员与缺失技能标记", () => {
  expect(compareBattleRecord([member, noSkill], null)).toEqual({
    status: "unknown",
    members: [
      { member, status: "unknown", unknowns: [] },
      { member: noSkill, status: "unknown", unknowns: ["技能"] },
    ],
  });
});

test("空技能 ID 即使练度达标也待确认", () => {
  expect(
    compareBattleRecord([noSkill], [{ ...own, charId: noSkill.char_id }]),
  ).toEqual({
    status: "unknown",
    members: [{ member: noSkill, status: "unknown", unknowns: ["技能"] }],
  });
});

test.each([null, []] as (BattleRecordMember[] | null)[])(
  "空编队 %p 无可比对队员",
  (squad) => {
    expect(compareBattleRecord(squad, [own])).toEqual({
      status: "unknown",
      members: [],
    });
  },
);
