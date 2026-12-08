// ============================================================
// API 类型定义 — 从 src/typings/api.d.ts 迁移
// declare namespace → export interface/type
// ============================================================

import type { BattleTask } from "@/shared/types/battle";

// --- ApiSystem ---

export interface ApiSystemConfig {
  isUnderMaintenance: boolean;
  isDebugMode: boolean;
  announcement: string;
  allowGameLogin: boolean;
  allowGameCreate: boolean;
  allowGameUpdate: boolean;
  allowGameDelete: boolean;
  /** 旧版本配置可能缺少此字段，默认值为 100。 */
  battleStartAP?: number;
  recaptchaScore?: number | null;
  captcha?: {
    autoPassV3: boolean;
    autoPassV4: boolean;
  };
  database?: {
    apiLogBatchSize: number;
    gameLogBatchSize: number;
    gameStatBatchSize: number;
  };
  apiVersion?: string | null;
}

export type ApiSystemConfigEditable = Pick<
  ApiSystemConfig,
  | "announcement"
  | "allowGameLogin"
  | "allowGameCreate"
  | "allowGameUpdate"
  | "allowGameDelete"
> & { battleStartAP: number };

export type ApiSystemConfigUpdate = Partial<ApiSystemConfigEditable>;

export interface ApiSystemHall {
  Account: string;
  nickName: string;
  totalAPCosts: number;
  level: number;
  avatar: {
    type: string;
    id: string;
  };
}

// --- ApiQQBot ---

export interface ApiQQBotSpecialNotifyParams {
  message: string;
  groups: string[];
}

export interface ApiQQBotSpecialNotifyResult {
  group: string;
  ok: boolean;
  message_id: number | null;
  error: string | null;
}

export const API_QQBOT_SPECIAL_NOTIFY_STATUS = {
  OK: "ok",
  PARTIAL_FAILED: "partial_failed",
  FAILED: "failed",
} as const;

export type ApiQQBotSpecialNotifyStatus =
  (typeof API_QQBOT_SPECIAL_NOTIFY_STATUS)[keyof typeof API_QQBOT_SPECIAL_NOTIFY_STATUS];

export interface ApiQQBotSpecialNotifyResponse {
  status: ApiQQBotSpecialNotifyStatus;
  results: ApiQQBotSpecialNotifyResult[];
}

// --- ApiUser ---

export interface ApiUserAuth {
  token: string;
}

export interface ApiUserInfo {
  uuid: string;
  email: string;
  permission: number;
  status: number; // 0封禁 -1未验证手机 1正常 2人工验证
  isAdmin: boolean;
  exp: number;
  slot: number;
  createdAt: number;
}

export interface ApiUserUser {
  ID: number;
  UserEmail: string;
  Password: string;
  UUID: string;
  Status: number;
  IP: string;
  Slot: number;
  QQ: string;
  Phone: string;
  Permission: number;
  CreatedTs: number;
  UpdateTs: number;
}

// --- ApiGame ---

export interface ApiGameConfig {
  accelerate_slot?: AccelerateSlot;
  /** 自动登录恢复截止时间（Unix 秒）。传 0 关闭；不传则保留原值。 */
  auto_login_until?: number;
  battle_tasks?: BattleTask[];
  battle_tasks_revision?: string;
  enable_building_arrange?: boolean;
  enable_workshop?: boolean;
  is_auto_battle?: boolean;
  keeping_ap?: number;
  recruit_ignore_robot?: boolean;
  recruit_reserve?: number;
  operator_development_tasks?: OperatorDevelopmentTask[];
}

export type AccelerateSlot =
  | "slot_5"
  | "slot_6"
  | "slot_7"
  | "slot_14"
  | "slot_15"
  | "slot_16"
  | "slot_24"
  | "slot_25"
  | "slot_26";

export interface OperatorDevelopmentTask {
  char_id: string;
  target: {
    evolve_phase: 0 | 1 | 2;
    level: number;
    skill_level: 1 | 2 | 3 | 4 | 5 | 6 | 7;
    masteries: { skill_id: string; target_level: 1 | 2 | 3 }[];
  };
}

export interface ApiGameScreenshot {
  uTCTime: number;
  fileName: string[];
  host: string;
  type: number;
  url: string;
}

export interface ApiGameAvatar {
  id: string;
  type: string;
}

export interface ApiGameStatus {
  androidDiamond: number;
  ap: number;
  avatar: ApiGameAvatar;
  avatarId: string;
  diamondShard: number;
  gachaTicket: number;
  gold: number;
  lastApAddTime: number;
  level: number;
  maxAp: number;
  nickName: string;
  recruitLicense: number;
  secretary: string;
  secretarySkinId: string;
  socialPoint: number;
  tenGachaTicket: number;
}

export interface ApiGameDetail {
  config: ApiGameGameConfig;
  building: ApiGameBuilding;
  consumable?: unknown;
  inventory?: Record<string, number>;
  lastFreshTs: number;
  screenshot: ApiGameScreenshot[];
  status: ApiGameStatus;
  troop?: { chars: Record<string, ApiGameChar> };
}

export interface ApiGameTrainingRoom {
  trainee: {
    charId: string;
    skillId: string;
  } | null;
  completeWorkTime: string;
}

export interface ApiGameManufactureRoom {
  formulaId: string;
}

export interface ApiGameTradingRoom {
  strategy: string;
}

export interface ApiGameBuilding {
  rooms: {
    TRAINING: Record<string, ApiGameTrainingRoom>;
    MANUFACTURE: Record<string, ApiGameManufactureRoom>;
    TRADING: Record<string, ApiGameTradingRoom>;
  };
}

export interface ApiGameLogs {
  logs: ApiGameLogEntry[];
  hasMore: boolean;
}

export interface ApiGameLogEntry {
  id: number;
  ts: number;
  name: string;
  logLevel: number;
  content: string;
}

export interface ApiGameGameStatus {
  account: string;
  password: string | null;
  platform: number;
  uuid: string;
  code: number; // -1=登陆失败 0=未开启/未初始化 1=登录中 2=运行中 3=游戏错误 8=已暂停
  text: string;
  nick_name: string;
  level: number;
  avatar: {
    type: string;
    id: string;
  };
  created_at: number;
  is_verify: boolean;
  ap: number;
}

export interface ApiGameCaptchaInfo {
  // GT3 字段
  challenge?: string;
  gt?: string;
  // GT4 字段
  geetestId?: string;
  riskType?: string;
  // 通用字段
  created: number;
  captcha_type: string;
}

export interface ApiGameGameConfig {
  account: string;
  accelerate_slot: AccelerateSlot;
  /** 自动登录恢复截止时间（Unix 秒），未开启为 null。 */
  auto_login_until: number | null;
  battle_tasks: BattleTask[];
  battle_tasks_revision?: string;
  battle_tasks_capability?: string;
  current_map: string;
  enable_building_arrange: boolean;
  enable_workshop: boolean;
  is_auto_battle: boolean;
  keeping_ap: number;
  recruit_ignore_robot: boolean;
  recruit_reserve: number;
  operator_development_tasks?: OperatorDevelopmentTask[];
}

export interface ApiGameGame {
  status: ApiGameGameStatus;
  captcha_info: ApiGameCaptchaInfo;
  game_config: ApiGameGameConfig;
}

export interface ApiGameSSR {
  account: string;
  nickName: string;
  avatar: ApiGameAvatar;
  gachaInfo: string;
  charId: string;
  createdAt: number;
}

export interface ApiGameCharModule {
  locked: boolean;
  level: number;
}
export interface ApiGameCharTemplate {
  skills: ApiGameChar["skills"] | null;
  modules?: Record<string, ApiGameCharModule | null> | null;
}

export interface ApiGameChar {
  charId: string; // 干员ID，如 "char_003_kalts"
  level: number; // 等级
  evolvePhase: number; // 精英化阶段 (0/1/2)
  potentialRank: number; // 潜能等级 (0-5)
  currentTmpl?: string;
  mainSkillLvl?: number;
  modules?: Record<string, ApiGameCharModule | null> | null;
  templates?: Record<string, ApiGameCharTemplate | null> | null;
  skills: {
    skillId: string;
    unlock: boolean;
    specializeLevel: number;
  }[];
}

export interface ApiGameLogEvent extends MessageEvent {
  name: string;
  content: string;
}

// --- Game account ---

export interface GameAccountForm {
  account: string;
  password: string;
  platform: number;
}

// --- HealthMonitor ---

export type HealthRecord = Record<string, string>;
