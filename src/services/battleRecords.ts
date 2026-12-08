import type { ApiGameChar, ApiGameCharTemplate, ApiGameCharModule, ApiGameDetail } from "@/shared/types/api";
import type { RequestResult } from "@/shared/types/service";
import type {
  BattleRecord,
  BattleRecordMember,
  BattleRecordMetadata,
  BattleRecordQuery,
  BattleRecordTab,
  BattleRecordAdoption,
  BattleRecordContributor,
  BattleRecordScan,
  BattleRecoveryState,
} from "@/shared/types/battleRecord";
import { ADOPTION_CAPABILITY, ADOPTION_STATES, ADOPTION_REASON_LABELS } from "@/shared/types/battleRecord";

interface BattleRecordsTransport {
  get<T>(url: string): Promise<RequestResult<T>>;
  post<T>(url: string, body?: unknown): Promise<RequestResult<T>>;
  fetchGameDetails(account: string): Promise<RequestResult<ApiGameDetail>>;
}

export const BATTLE_RECORD_PAGE_SIZE = 20;
const validHash = (value: unknown): value is string =>
  typeof value === "string" && /^[a-f0-9]{64}$/i.test(value);
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const integer = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

function modulesOf(value: unknown): Record<string, ApiGameCharModule | null> | null {
  if (!object(value)) return null;
  return Object.fromEntries(Object.entries(value).map(([id, item]) => [id,
    object(item) && typeof item.locked === "boolean" && integer(item.level)
      ? { locked: item.locked, level: item.level } : null,
  ]));
}

function templatesOf(value: unknown): Record<string, ApiGameCharTemplate | null> | null {
  if (!object(value)) return null;
  return Object.fromEntries(Object.entries(value).map(([id, item]) => {
    if (!object(item)) return [id, null];
    const skills = Array.isArray(item.skills) && item.skills.every((skill) => object(skill) && typeof skill.skillId === "string" && typeof skill.unlock === "boolean" && integer(skill.specializeLevel))
      ? item.skills as ApiGameChar["skills"] : null;
    return [id, { skills, modules: modulesOf(item.modules) }];
  }));
}

function isMember(value: unknown): value is BattleRecordMember {
  if (!object(value)) return false;
  return (
    ["char_id", "tmpl_id", "skill_id", "uniequip_id"].every(
      (key) => typeof value[key] === "string",
    ) &&
    !!value.char_id &&
    [
      "level",
      "evolve_phase",
      "potential_rank",
      "skill_level",
      "uniequip_level",
    ].every((key) => integer(value[key]))
  );
}

function isRecord(value: unknown, tab: BattleRecordTab): value is BattleRecord {
  if (
    !object(value) ||
    !validHash(value.replay_hash) ||
    typeof value.stage_id !== "string" ||
    !value.stage_id
  )
    return false;
  const metadata = value.metadata;
  if (
    !object(metadata) ||
    !["name", "description"].every(
      (key) => metadata[key] === undefined || typeof metadata[key] === "string",
    )
  )
    return false;
  if (
    value.squad !== null &&
    (!Array.isArray(value.squad) || !value.squad.every(isMember))
  )
    return false;
  if (
    !object(value.stats) ||
    !["adopter_count", "success_count", "total_count"].every(
      (key) => object(value.stats) && integer(value.stats[key]),
    )
  )
    return false;
  if (tab === "mine")
    return (
      typeof value.account === "string" &&
      integer(value.created_at) &&
      (value.source_replay_hash === null ||
        validHash(value.source_replay_hash)) &&
      (value.published_at === null || integer(value.published_at))
    );
  return (
    integer(value.published_at) &&
    typeof value.nickname === "string" &&
    object(value.avatar)
  );
}

function isAdoption(value: unknown): value is BattleRecordAdoption {
  return object(value) &&
    ["adoption_id", "request_id", "account", "stage_id"].every((key) => typeof value[key] === "string" && !!value[key]) &&
    validHash(value.replay_hash) && typeof value.status === "string" &&
    ADOPTION_STATES.some((status) => status === value.status) &&
    typeof value.game_settled === "boolean" && integer(value.created_at) && integer(value.updated_at) &&
    (value.reason === undefined || typeof value.reason === "string") &&
    (value.result_replay_hash === undefined || validHash(value.result_replay_hash));
}

function adoptionData(response: RequestResult<unknown>): Record<string, unknown> {
  if (response?.code !== 1) {
    const reason = object(response?.data) ? response.data.reason : undefined;
    throw new Error(typeof reason === "string" && ADOPTION_REASON_LABELS[reason] || response?.message || "采用请求失败，请稍后重试");
  }
  if (!object(response.data) || response.data.capability !== ADOPTION_CAPABILITY)
    throw new Error("后端尚未启用安全采用能力，暂不可采用或取消");
  return response.data;
}

function dataOf<T>(response: RequestResult<T>): T {
  if (!response || response.code !== 1)
    throw new Error(response?.message || "请求失败，请稍后重试");
  return response.data;
}

export class BattleRecordsApi {
  constructor(private client: BattleRecordsTransport) {}

  async list(
    tab: BattleRecordTab,
    query: BattleRecordQuery,
  ): Promise<BattleRecord[]> {
    if (!Number.isInteger(query.page) || query.page < 1 || query.page > 1000000)
      throw new Error("页码无效");
    const params = new URLSearchParams({
      page: String(query.page),
      limit: String(BATTLE_RECORD_PAGE_SIZE),
    });
    if (tab === "mine" && query.account) params.set("account", query.account);
    if (query.stage?.trim()) params.set("stage_id", query.stage.trim());
    const data: unknown = dataOf(
      await this.client.get<unknown>(`/battleRecords/${tab}?${params}`),
    );
    if (!Array.isArray(data) || !data.every((record) => isRecord(record, tab)))
      throw new Error("录像列表格式异常，请联系管理员");
    return data;
  }

  async scanPublished(stage: string, cursor: string): Promise<BattleRecordScan> {
    if (!stage.trim() || cursor.length > 1024) throw new Error("请选择关卡或重新扫描");
    const params = new URLSearchParams({ stage_id: stage, cursor, limit: "100" });
    const data: unknown = dataOf(await this.client.get<unknown>(`/battleRecords/published/scan?${params}`));
    if (!object(data) || data.capability !== "battle-record-discovery-v1") throw new Error("后端尚未启用稳定扫描，不能进行跨页推荐");
    if (!Array.isArray(data.records) || !data.records.every((row) => isRecord(row, "published")) || typeof data.next_cursor !== "string" || data.next_cursor.length > 1024) throw new Error("扫描结果格式异常");
    return { records: data.records, next_cursor: data.next_cursor } as BattleRecordScan;
  }

  async contributors(page: number): Promise<BattleRecordContributor[]> {
    if (!Number.isInteger(page) || page < 1 || page > 1000000) throw new Error("贡献榜页码无效");
    const data: unknown = dataOf(await this.client.get<unknown>(`/battleRecords/contributors?page=${page}&limit=${BATTLE_RECORD_PAGE_SIZE}`));
    if (!Array.isArray(data) || !data.every((row) => object(row) && integer(row.rank) && row.rank > 0 && integer(row.original_count) && row.original_count > 0 && typeof row.nickname === "string" && object(row.avatar))) throw new Error("贡献榜格式异常");
    return data.map((row) => ({ rank: row.rank, nickname: row.nickname, avatar: row.avatar, original_count: row.original_count }));
  }

  async recovery(account: string): Promise<BattleRecoveryState> {
    if (!account.trim()) throw new Error("请选择账号");
    const data: unknown = dataOf(await this.client.get<unknown>(`/battleRecordRecovery/?${new URLSearchParams({ account })}`));
    if (!object(data) || data.capability !== "battle-recovery-v1") throw new Error("后端尚未启用安全换源能力");
    if (typeof data.enabled !== "boolean" || !Array.isArray(data.recoveries) || !data.recoveries.every((row) => object(row) && typeof row.id === "string" && typeof row.stage_id === "string" && validHash(row.replay_hash) && typeof row.reason === "string" && integer(row.created_at) && (row.adoption_id === undefined || typeof row.adoption_id === "string") && (row.status === "stopped" || ADOPTION_STATES.some((status) => status === row.status)))) throw new Error("恢复记录格式异常");
    return { enabled: data.enabled, recoveries: data.recoveries.map((row) => ({ id: row.id, stage_id: row.stage_id, replay_hash: row.replay_hash, reason: row.reason, created_at: row.created_at, status: row.status, ...(row.adoption_id ? { adoption_id: row.adoption_id } : {}) })) };
  }

  async setRecovery(account: string, enabled: boolean): Promise<boolean> {
    if (!account.trim() || typeof enabled !== "boolean") throw new Error("请选择账号和有效开关");
    const data: unknown = dataOf(await this.client.post<unknown>("/battleRecordRecovery/", { account, enabled }));
    if (!object(data) || data.capability !== "battle-recovery-v1") throw new Error("后端尚未启用安全换源能力");
    if (typeof data.enabled !== "boolean" || data.enabled !== enabled) throw new Error("恢复开关结果格式异常，请刷新核对");
    return data.enabled;
  }

  async listAdoptions(account: string, page: number): Promise<BattleRecordAdoption[]> {
    if (!account.trim() || !Number.isInteger(page) || page < 1 || page > 1000000)
      throw new Error("请选择账号和有效页码");
    const params = new URLSearchParams({ account, page: String(page), limit: String(BATTLE_RECORD_PAGE_SIZE) });
    const data = adoptionData(await this.client.get<unknown>(`/battleRecordAdoptions?${params}`));
    if (!Array.isArray(data.adoptions) || !data.adoptions.every((row) => isAdoption(row) && row.account === account))
      throw new Error("采用记录格式异常，请联系管理员");
    return data.adoptions;
  }

  async adopt(hash: string, account: string, requestID: string): Promise<BattleRecordAdoption> {
    if (!validHash(hash) || !account.trim() || !/^[A-Za-z0-9_-]{1,128}$/.test(requestID))
      throw new Error("录像、目标账号或采用请求标识无效");
    const data = adoptionData(await this.client.post<unknown>(`/battleRecords/${hash.toLowerCase()}/adopt`, { account, request_id: requestID }));
    if (!isAdoption(data.adoption) || data.adoption.account !== account || data.adoption.replay_hash !== hash.toLowerCase())
      throw new Error("采用结果格式异常，请刷新记录核对；重试将沿用原请求");
    return data.adoption;
  }

  async cancelAdoption(id: string, account: string): Promise<void> {
    if (!id || !account.trim()) throw new Error("采用标识或账号无效");
    adoptionData(await this.client.post<unknown>(`/battleRecordAdoptions/${encodeURIComponent(id)}/cancel`, { account }));
  }

  async box(account: string): Promise<ApiGameChar[]> {
    const details = dataOf(await this.client.fetchGameDetails(account));
    const chars: unknown = details?.troop?.chars;
    if (!object(chars)) throw new Error("账号干员信息尚不可用，请稍后重试");
    const values = Object.values(chars);
    if (
      !values.every(
        (value): value is ApiGameChar =>
          object(value) &&
          typeof value.charId === "string" &&
          ["level", "evolvePhase", "potentialRank"].every((key) =>
            integer(value[key]),
          ) &&
          (value.currentTmpl === undefined ||
            typeof value.currentTmpl === "string") &&
          Array.isArray(value.skills) &&
          value.skills.every(
            (skill) =>
              object(skill) &&
              typeof skill.skillId === "string" &&
              typeof skill.unlock === "boolean" &&
              integer(skill.specializeLevel),
          ),
      )
    ) {
      throw new Error("账号干员信息格式异常");
    }
    return values.map((value) => {
      const result = { ...value };
      if (value.mainSkillLvl !== undefined && (!integer(value.mainSkillLvl) || value.mainSkillLvl < 1 || value.mainSkillLvl > 7)) delete result.mainSkillLvl;
      if (value.modules !== undefined) result.modules = modulesOf(value.modules);
      if (value.templates !== undefined) result.templates = templatesOf(value.templates);
      return result;
    });
  }

  private async mutate(
    hash: string,
    action: string,
    body?: BattleRecordMetadata,
  ) {
    if (!validHash(hash)) throw new Error("录像标识无效");
    dataOf(
      await this.client.post<null>(
        `/battleRecords/${hash.toLowerCase()}/${action}`,
        body,
      ),
    );
  }

  publish(hash: string) {
    return this.mutate(hash, "publish");
  }
  unpublish(hash: string) {
    return this.mutate(hash, "unpublish");
  }

  async updateMetadata(hash: string, metadata: BattleRecordMetadata) {
    const body = {
      name: metadata.name.trim(),
      description: metadata.description.trim(),
    };
    if (
      Object.values(body).some((text) =>
        /[\u0000\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u.test(
          text,
        ),
      )
    ) {
      throw new Error("名称或描述含无效字符");
    }
    if ([...body.name].length > 30) throw new Error("名称最多 30 个字符");
    if ([...body.description].length > 300)
      throw new Error("描述最多 300 个字符");
    return this.mutate(hash, "metadata", body);
  }
}
