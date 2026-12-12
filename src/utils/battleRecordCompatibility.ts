import type { ApiGameChar } from "@/shared/types/api";
import type { BattleRecordMember } from "@/shared/types/battleRecord";

export interface BattleRecordComparison {
  status: "insufficient" | "unknown";
  shortages: string[];
  unknowns: string[];
}

export function compareBattleRecord(
  squad: BattleRecordMember[] | null,
  chars: ApiGameChar[] | null,
  charName: (id: string) => string = (id) => id,
): BattleRecordComparison {
  const shortages: string[] = [];
  const unknowns: string[] = [];
  if (!squad?.length) {
    return { status: "unknown", shortages, unknowns: ["暂无可解析的编队信息"] };
  }
  if (!chars) {
    return {
      status: "unknown",
      shortages,
      unknowns: ["请选择账号并加载干员信息"],
    };
  }
  const roster = new Map(chars.map((char) => [char.charId, char]));
  for (const member of squad) {
    const name = charName(member.char_id);
    const own = roster.get(member.char_id);
    if (!own) {
      shortages.push(`${name}：未持有`);
      continue;
    }
    if (own.evolvePhase < member.evolve_phase)
      shortages.push(`${name}：精英阶段低于来源`);
    if (own.evolvePhase === member.evolve_phase && own.level < member.level) {
      shortages.push(`${name}：等级低于来源`);
    }
    if (own.potentialRank < member.potential_rank)
      shortages.push(`${name}：潜能低于来源`);
    const targetTemplate =
      member.tmpl_id === own.charId && !own.currentTmpl ? "" : member.tmpl_id;
    if (targetTemplate !== (own.currentTmpl || "")) {
      unknowns.push(`${name}：非当前模板，解锁与技能信息待确认`);
    } else if (member.skill_id) {
      const skill = own.skills.find((item) => item.skillId === member.skill_id);
      if (!skill?.unlock) shortages.push(`${name}：来源技能未解锁`);
      else if (skill.specializeLevel < Math.max(0, member.skill_level - 7))
        shortages.push(`${name}：技能专精低于来源`);
      unknowns.push(`${name}：基础技能等级未提供`);
    }
    if (member.uniequip_id) unknowns.push(`${name}：模组与等级未提供`);
  }
  return {
    status: shortages.length ? "insufficient" : "unknown",
    shortages,
    unknowns,
  };
}
