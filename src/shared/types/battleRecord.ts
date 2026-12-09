export type BattleRecordTab = "mine" | "published";

export interface BattleRecordMember {
  char_id: string;
  tmpl_id: string;
  level: number;
  evolve_phase: number;
  potential_rank: number;
  skill_id: string;
  skill_level: number;
  uniequip_id: string;
  uniequip_level: number;
}

export interface BattleRecordMetadata {
  name: string;
  description: string;
}

interface BattleRecordBase {
  replay_hash: string;
  stage_id: string;
  metadata: Partial<BattleRecordMetadata>;
  squad: BattleRecordMember[] | null;
  stats: { adopter_count: number; success_count: number; total_count: number };
}

export interface OwnBattleRecord extends BattleRecordBase {
  account: string;
  source_replay_hash: string | null;
  published_at: number | null;
  created_at: number;
}

export interface PublishedBattleRecord extends BattleRecordBase {
  published_at: number;
  nickname: string;
  avatar: { type?: string; id?: string };
}

export type BattleRecord = OwnBattleRecord | PublishedBattleRecord;

export interface BattleRecordQuery {
  page: number;
  account?: string;
  stage?: string;
}
