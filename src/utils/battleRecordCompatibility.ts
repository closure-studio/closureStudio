import type { ApiGameChar } from "@/shared/types/api";
import type { BattleRecordMember } from "@/shared/types/battleRecord";

export interface BattleRecordComparison {
  status: "compatible" | "insufficient" | "unknown";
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
    let skills: ApiGameChar["skills"] | null = own.skills;
    let modules = own.modules;
    const targetTemplate = member.tmpl_id === own.charId && !own.currentTmpl ? "" : member.tmpl_id;
    if (targetTemplate !== (own.currentTmpl || "")) {
      const form = targetTemplate && own.templates?.[targetTemplate];
      if (targetTemplate && own.templates && !(targetTemplate in own.templates)) {
        shortages.push(`${name}：来源模板未解锁`);
        continue;
      }
      if (!form) {
        unknowns.push(`${name}：非当前模板，解锁与技能信息待确认`);
        continue;
      }
      skills = form.skills;
      modules = form.modules;
    }
    if (member.skill_id) {
      const skill = skills?.find((item) => item?.skillId === member.skill_id);
      if (!skills) unknowns.push(`${name}：技能信息待确认`);
      else if (!skill?.unlock) shortages.push(`${name}：来源技能未解锁`);
      else {
        if (skill.specializeLevel < Math.max(0, member.skill_level - 7))
          shortages.push(`${name}：技能专精低于来源`);
        if (!Number.isSafeInteger(own.mainSkillLvl) || !own.mainSkillLvl || own.mainSkillLvl < 1 || own.mainSkillLvl > 7)
          unknowns.push(`${name}：基础技能等级未提供`);
        else if (own.mainSkillLvl + skill.specializeLevel < member.skill_level && skill.specializeLevel >= Math.max(0, member.skill_level - 7))
          shortages.push(`${name}：技能等级低于来源`);
      }
    }
    if (member.uniequip_id) {
      const module = modules?.[member.uniequip_id];
      if (!modules || (member.uniequip_id in modules && !module))
        unknowns.push(`${name}：模组与等级未提供`);
      else if (!module || module.locked || module.level < member.uniequip_level)
        shortages.push(`${name}：来源模组未解锁或等级不足`);
    }
  }
  return {
    status: shortages.length ? "insufficient" : unknowns.length ? "unknown" : "compatible",
    shortages,
    unknowns,
  };
}
