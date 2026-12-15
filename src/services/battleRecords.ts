import type {
  ApiGameChar,
  ApiGameConfig,
  ApiGameDetail,
  ApiGameLogs,
} from "@/shared/types/api";
import type { BattleTask } from "@/shared/types/battle";
import type { RequestResult } from "@/shared/types/service";
import type {
  BattleRecord,
  BattleRecordMember,
  BattleRecordMetadata,
  BattleRecordQuery,
  BattleRecordTab,
} from "@/shared/types/battleRecord";

interface BattleRecordsTransport {
  get<T>(url: string): Promise<RequestResult<T>>;
  post<T>(url: string, body?: unknown): Promise<RequestResult<T>>;
  fetchGameDetails(account: string): Promise<RequestResult<ApiGameDetail>>;
  doUpdateGameConf(
    account: string,
    config: ApiGameConfig,
  ): Promise<RequestResult<void>>;
}

export const BATTLE_RECORD_PAGE_SIZE = 20;
const validHash = (value: unknown): value is string =>
  typeof value === "string" && /^[a-f0-9]{64}$/i.test(value);
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const integer = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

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

  async tasks(account: string): Promise<BattleTask[]> {
    if (!account.trim()) throw new Error("请先选择托管账号");
    const details = dataOf(await this.client.fetchGameDetails(account));
    const tasks: unknown = details?.config?.battle_tasks;
    if (
      !Array.isArray(tasks) ||
      !tasks.every(
        (task): task is BattleTask =>
          object(task) &&
          typeof task.stage_id === "string" &&
          !!task.stage_id.trim() &&
          ((task.mode === "LOOP" && task.replay_hash === undefined) ||
            (task.mode === "ADOPT" &&
              typeof task.replay_hash === "string" &&
              /^[a-f0-9]{64}$/.test(task.replay_hash))),
      )
    )
      throw new Error(
        "作战队列信息尚不可用或格式异常，请刷新后核对，未保存任何改动",
      );
    return tasks;
  }

  async logs(account: string, before = 0): Promise<ApiGameLogs> {
    if (!account.trim() || !integer(before))
      throw new Error("账号或日志游标无效");
    const data: unknown = dataOf(
      await this.client.get<unknown>(
        `/game/log/${encodeURIComponent(account)}/${before}`,
      ),
    );
    if (
      !object(data) ||
      typeof data.hasMore !== "boolean" ||
      !Array.isArray(data.logs) ||
      !data.logs.every(
        (log) =>
          object(log) &&
          integer(log.id) &&
          log.id > 0 &&
          integer(log.ts) &&
          typeof log.content === "string" &&
          typeof log.name === "string" &&
          integer(log.logLevel),
      )
    )
      throw new Error("账号日志格式异常，请稍后重试");
    return { logs: data.logs, hasMore: data.hasMore };
  }

  async adopt(hash: string, account: string, stage: string): Promise<boolean> {
    if (!validHash(hash) || !account.trim() || !stage.trim())
      throw new Error("录像、关卡或目标账号无效");
    const tasks = await this.tasks(account);
    const replayHash = hash.toLowerCase();
    if (
      tasks.some(
        (task) =>
          task.mode === "ADOPT" &&
          task.stage_id === stage &&
          task.replay_hash === replayHash,
      )
    )
      return false;
    const unconfirmed =
      "请求结果未确认，请先核对作战队列或日志，不要直接重复使用";
    let response: RequestResult<void>;
    try {
      // The API replaces the full queue; read it at confirmation time, not from the page cache.
      response = await this.client.doUpdateGameConf(account, {
        battle_tasks: [
          ...tasks,
          { stage_id: stage, mode: "ADOPT", replay_hash: replayHash },
        ],
      });
    } catch (cause) {
      throw new Error(unconfirmed, { cause });
    }
    if (response?.code === 0) dataOf(response);
    if (response?.code !== 1) throw new Error(unconfirmed);
    return true;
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
    return values;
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
