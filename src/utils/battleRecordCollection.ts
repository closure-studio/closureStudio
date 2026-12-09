import type { BattleRecord } from "@/shared/types/battleRecord";
import type { BattleRecordsApi } from "@/services/battleRecords";
import { BATTLE_RECORD_PAGE_SIZE } from "@/services/battleRecords";

export type CollectionEntry = Pick<BattleRecord, "stage_id" | "replay_hash">;
export interface BattleRecordCollection {
  name: string;
  entries: CollectionEntry[];
}
const HEADER = "作业合集 v1";
export const COLLECTION_LIMIT = 100;

export function encodeCollection(
  name: string,
  entries: CollectionEntry[],
): string {
  const title = name.trim();
  if (
    !title ||
    [...title].length > 30 ||
    /[\u0000-\u001f\u007f\uD800-\uDFFF]/u.test(title)
  )
    throw new Error("合集名称需为 1–30 个字符，不能包含换行或控制字符");
  if (!entries.length || entries.length > COLLECTION_LIMIT)
    throw new Error(`请加入 1–${COLLECTION_LIMIT} 份已发布录像`);
  const seen = new Set<string>();
  const lines = entries.map(({ stage_id, replay_hash }) => {
    if (
      !/^[a-zA-Z0-9_#@.-]{1,128}$/.test(stage_id) ||
      !/^[a-f0-9]{64}$/i.test(replay_hash)
    )
      throw new Error("合集关卡或录像标识无效");
    const hash = replay_hash.toLowerCase();
    if (seen.has(hash)) throw new Error("合集中存在重复录像");
    seen.add(hash);
    return `${stage_id} ${hash}`;
  });
  return [HEADER, title, ...lines].join("\n");
}

export function decodeCollection(text: string): BattleRecordCollection {
  if (text.length > 20000)
    throw new Error("分享文本过长，请检查是否粘贴了其他内容");
  const lines = text
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.shift() !== HEADER)
    throw new Error("无法识别分享文本，请复制完整的作业合集文本");
  const name = lines.shift() ?? "";
  const entries = lines.map((line) => {
    const parts = line.split(/\s+/);
    if (parts.length !== 2) throw new Error("合集条目格式无效");
    return { stage_id: parts[0], replay_hash: parts[1].toLowerCase() };
  });
  encodeCollection(name, entries);
  return { name, entries };
}

export async function resolveCollection(
  api: Pick<BattleRecordsApi, "list">,
  entries: CollectionEntry[],
  active: () => boolean,
): Promise<(BattleRecord | null)[] | null> {
  encodeCollection("核验", entries);
  const found = new Map<string, BattleRecord>();
  for (const stage of new Set(entries.map((entry) => entry.stage_id))) {
    const wanted = entries.filter((entry) => entry.stage_id === stage);
    const seen = new Set<string>();
    for (let page = 1; ; page++) {
      if (!active()) return null;
      const rows = await api.list("published", { stage, page });
      if (!active()) return null;
      const before = seen.size;
      for (const row of rows) {
        if (row.stage_id !== stage)
          throw new Error("查询结果关卡不一致，请重新核验");
        seen.add(row.replay_hash);
        if (wanted.some((entry) => entry.replay_hash === row.replay_hash))
          found.set(row.replay_hash, row);
      }
      if (
        wanted.every((entry) => found.has(entry.replay_hash)) ||
        rows.length < BATTLE_RECORD_PAGE_SIZE
      )
        break;
      if (seen.size === before) throw new Error("分页结果重复，请重新核验");
    }
  }
  return entries.map((entry) => found.get(entry.replay_hash) ?? null);
}
