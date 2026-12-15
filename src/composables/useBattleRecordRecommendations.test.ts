import { effectScope, nextTick, ref } from "vue";
import type { PublishedBattleRecord } from "@/shared/types/battleRecord";
import { useBattleRecordRecommendations } from "./useBattleRecordRecommendations";

const available: PublishedBattleRecord = {
  replay_hash: "a".repeat(64),
  stage_id: "main_01-07",
  published_at: 1,
  nickname: "player",
  avatar: {},
  metadata: {},
  squad: null,
  stats: { adopter_count: 0, success_count: 0, total_count: 0 },
};
const missing: PublishedBattleRecord = {
  ...available,
  replay_hash: "b".repeat(64),
  published_at: 2,
  squad: [
    {
      char_id: "char_002_amiya",
      tmpl_id: "",
      evolve_phase: 2,
      level: 60,
      potential_rank: 2,
      skill_id: "sk1",
      skill_level: 8,
      uniequip_id: "",
      uniequip_level: 0,
    },
  ],
};

test("扫描优先展示无已知不足的录像，取消和切换账号均清空列表与比对缓存", async () => {
  const scope = effectScope();
  const account = ref("first");
  const api = { list: async () => [missing, available] };
  const { rows, comparison, scan, cancel } = scope.run(() =>
    useBattleRecordRecommendations(
      api,
      account,
      ref(available.stage_id),
      ref([]),
    ),
  )!;
  try {
    await nextTick();
    expect(rows.value).toEqual([available, missing]);
    const cached = comparison(rows.value[1]);
    expect(cached.status).toBe("insufficient");
    expect(comparison(missing)).toBe(cached);
    cancel();
    expect(rows.value).toEqual([]);
    expect(comparison(missing)).toBeUndefined();

    await scan();
    expect(rows.value).toHaveLength(2);
    expect(comparison(available).status).toBe("unknown");
    account.value = "second";
    expect(rows.value).toEqual([]);
    expect(comparison(available)).toBeUndefined();
  } finally {
    scope.stop();
  }
});

test("切换账号后迟到的旧响应不能覆盖新列表或恢复旧比对", async () => {
  const scope = effectScope();
  const account = ref("first");
  let finish!: (records: PublishedBattleRecord[]) => void;
  const pending = new Promise<PublishedBattleRecord[]>((resolve) => {
    finish = resolve;
  });
  const api = {
    list: () =>
      account.value === "first" ? pending : Promise.resolve([available]),
  };
  const { rows, comparison, loading } = scope.run(() =>
    useBattleRecordRecommendations(
      api,
      account,
      ref(available.stage_id),
      ref([]),
    ),
  )!;
  try {
    expect(loading.value).toBe(true);
    account.value = "second";
    await nextTick();
    expect(rows.value).toEqual([available]);
    finish([missing]);
    await pending;
    expect(rows.value).toEqual([available]);
    expect(comparison(missing)).toBeUndefined();
    expect(comparison(available).status).toBe("unknown");
  } finally {
    scope.stop();
  }
});
