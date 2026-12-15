import type { ApiGameChar } from "@/shared/types/api";
import type { BattleRecordMember } from "@/shared/types/battleRecord";

type Dimension = "精英" | "等级" | "潜能" | "技能" | "专精";
export type MemberCheck = { member: BattleRecordMember } & (
  | { status: "ok" }
  | { status: "short"; dimensions: Dimension[] }
  | { status: "missing" }
  | { status: "unknown" }
);

export interface BattleRecordComparison {
  status: "insufficient" | "unknown";
  members: MemberCheck[];
}

export function compareBattleRecord(
  squad: BattleRecordMember[] | null,
  chars: ApiGameChar[] | null,
): BattleRecordComparison {
  if (!squad?.length) return { status: "unknown", members: [] };
  const roster = chars && new Map(chars.map((char) => [char.charId, char]));
  const members = squad.map<MemberCheck>((member) => {
    if (!roster) return { member, status: "unknown" };
    const own = roster.get(member.char_id);
    if (!own) return { member, status: "missing" };

    const dimensions: Dimension[] = [];
    if (own.evolvePhase < member.evolve_phase) dimensions.push("精英");
    if (own.evolvePhase === member.evolve_phase && own.level < member.level)
      dimensions.push("等级");
    if (own.potentialRank < member.potential_rank) dimensions.push("潜能");
    const sameForm = matchesRecordForm(member, own);
    if (sameForm && member.skill_id) {
      const skill = own.skills.find((item) => item.skillId === member.skill_id);
      if (!skill?.unlock) dimensions.push("技能");
      else if (skill.specializeLevel < member.skill_level - 7)
        dimensions.push("专精");
    }
    if (dimensions.length) return { member, status: "short", dimensions };
    // 账号只提供当前形态的技能解锁和专精，不提供基础技能等级与模组。
    if (
      !sameForm ||
      member.uniequip_id ||
      (member.skill_id && member.skill_level <= 7)
    )
      return { member, status: "unknown" };
    return { member, status: "ok" };
  });
  const insufficient = members.some(
    ({ status }) => status === "short" || status === "missing",
  );
  return { status: insufficient ? "insufficient" : "unknown", members };
}

export function matchesRecordForm(
  member: BattleRecordMember,
  own: ApiGameChar,
) {
  return own.currentTmpl
    ? member.tmpl_id === own.currentTmpl
    : !member.tmpl_id || member.tmpl_id === own.charId;
}
