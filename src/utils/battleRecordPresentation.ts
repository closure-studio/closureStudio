import type { ApiGameChar } from "@/shared/types/api";
import type { BattleRecord } from "@/shared/types/battleRecord";
import { matchesRecordForm } from "./battleRecordCompatibility";

type SuccessRate =
  { kind: "new" } | { kind: "invalid" } | { kind: "rate"; value: number };

export function battleRecordSuccessRate({
  success_count,
  total_count,
}: BattleRecord["stats"]): SuccessRate {
  if (success_count > total_count) return { kind: "invalid" };
  if (total_count === 0) return { kind: "new" };
  const percent = Math.round((success_count / total_count) * 100);
  return { kind: "rate", value: Math.max(0, Math.min(100, percent)) };
}

type Member = NonNullable<BattleRecord["squad"]>[number];
export type BattleRecordPageOrder = "latest" | "adopters" | "successes";

export function sortBattleRecordPage(
  rows: BattleRecord[],
  order: BattleRecordPageOrder,
): BattleRecord[] {
  if (order === "latest") return [...rows];
  const key = order === "adopters" ? "adopter_count" : "success_count";
  return [...rows].sort(
    (a, b) =>
      b.stats[key] - a.stats[key] ||
      (b.published_at ?? 0) - (a.published_at ?? 0) ||
      a.replay_hash.localeCompare(b.replay_hash),
  );
}

export function describeRecordSkill(
  member: Member,
  chars: ApiGameChar[] | null,
): string {
  if (!member.skill_id) return "技能信息待确认";
  const own = chars?.find((char) => char.charId === member.char_id);
  const skills = own && matchesRecordForm(member, own) ? own.skills : undefined;
  const index =
    skills?.findIndex((skill) => skill.skillId === member.skill_id) ?? -1;
  const skill =
    index >= 0
      ? `${["一", "二", "三"][index] ?? index + 1}技能`
      : "技能序号待确认";
  const level = member.skill_level;
  const label =
    !Number.isInteger(level) || level < 1 || level > 10
      ? "等级待确认"
      : level <= 7
        ? `${level}级`
        : `7级＋专${["一", "二", "三"][level - 8]}`;
  return `${skill} · ${label}`;
}

export function describeRecordEquipment(member: Member): string {
  return [
    member.tmpl_id && member.tmpl_id !== member.char_id
      ? "特殊形态（名称待确认）"
      : "",
    member.uniequip_id
      ? `模组${Number.isInteger(member.uniequip_level) && member.uniequip_level > 0 ? `${member.uniequip_level}级` : "等级待确认"}（名称待确认）`
      : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
