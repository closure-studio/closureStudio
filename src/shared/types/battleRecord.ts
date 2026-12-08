export type BattleRecordTab = "mine" | "published";

export const ADOPTION_CAPABILITY = "battle-record-adoption-v1";
export const ADOPTION_STATES = [
  "queued", "pending_result", "succeeded", "failed", "uncertain",
  "cancelled", "legacy_unverified",
] as const;
export type AdoptionState = (typeof ADOPTION_STATES)[number];
export interface BattleRecordAdoption {
  adoption_id: string;
  request_id: string;
  account: string;
  stage_id: string;
  replay_hash: string;
  status: AdoptionState;
  reason?: string;
  game_settled: boolean;
  result_replay_hash?: string;
  created_at: number;
  updated_at: number;
}
export const ADOPTION_STATE_LABELS: Record<AdoptionState, string> = {
  queued: "排队中",
  pending_result: "已领取，执行结果待确认",
  succeeded: "采用成功，新代理已确认",
  failed: "采用失败",
  uncertain: "结果待确认，不会自动重试",
  cancelled: "已取消",
  legacy_unverified: "历史任务未核验，不会自动执行",
};
export const ADOPTION_REASON_LABELS: Record<string, string> = {
  adoption_permission_denied: "只有管理员可以采用录像",
  account_not_bound: "该账号已不在当前用户的托管列表中",
  queue_conflict: "任务列表已变化，请重新加载后复核；当前草稿已保留",
  request_conflict: "采用请求标识与原请求不一致，请刷新采用记录后核对",
  adoption_blocked: "该账号有待确认的采用结果，不能重新采用",
  adoption_not_queued: "该任务已被领取或结束，不能再取消，请刷新结果",
  replay_unavailable: "来源录像已不可用",
  precondition_failed: "执行前检查未通过",
  stage_not_three_star: "目标关卡尚未三星",
  roster_mismatch: "当前编队无法适配来源录像",
  not_three_star: "战斗未达到三星",
  replay_save_unconfirmed: "游戏已结算，但新代理尚未确认",
  replay_persist_failed: "游戏已结算，但录像结果保存失败",
  preflight_failed: "编队适配或预跑失败",
  preflight_timeout: "预跑超时",
  insufficient_ap: "理智不足或已达到保留阈值",
  game_result_unconfirmed: "游戏结果尚无法确认，请在官方客户端核验",
};

export interface BattleRecoveryRecord {
  id: string;
  stage_id: string;
  replay_hash: string;
  adoption_id?: string;
  reason: string;
  status: AdoptionState | "stopped";
  created_at: number;
}
export interface BattleRecoveryState {
  enabled: boolean;
  recoveries: BattleRecoveryRecord[];
}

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

export interface BattleRecordContributor {
  rank: number;
  nickname: string;
  avatar: { type?: string; id?: string };
  original_count: number;
}
export interface BattleRecordScan {
  records: PublishedBattleRecord[];
  next_cursor: string;
}

export interface BattleRecordQuery {
  page: number;
  account?: string;
  stage?: string;
}
