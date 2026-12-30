jest.mock("@/services/apiClient", () => ({
  __esModule: true,
  default: {
    fetchGameList: jest.fn(),
    doUpdateGameConf: jest.fn(),
    doGamePause: jest.fn(),
    getHostServer: jest.fn(),
  },
}));

jest.mock("@/services/captcha", () => ({
  __esModule: true,
  arknightsGameCaptcha: jest.fn(),
}));

jest.mock("@/utils/toast", () => ({
  __esModule: true,
  setMsg: jest.fn(),
}));

jest.mock("@/shared/components/dialog/dialog", () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock("@/components/dashboard/dialogs/NewSSRNotice.vue", () => ({
  __esModule: true,
  default: {},
}));

jest.mock("@/stores/useUserStore", () => ({
  __esModule: true,
  useUserStore: jest.fn(() => ({ token: "test-token", info: { permission: 0, slot: 1 } })),
}));

import { createPinia, setActivePinia } from "pinia";
import type { ApiGameGame } from "@/shared/types/api";
import { Permission } from "@/constants/auth";
import { useGamesStore } from "./useGamesStore";
import { useUserStore } from "@/stores/useUserStore";
import apiClient from "@/services/apiClient";

function createGame(account: string): ApiGameGame {
  return {
    status: {
      account,
      password: "secret",
      platform: 1,
      uuid: `${account}-uuid`,
      code: 0,
      text: "",
      nick_name: "",
      level: 1,
      avatar: { type: "", id: "" },
      created_at: 0,
      is_verify: false,
      ap: 0,
    },
    captcha_info: { created: 0, captcha_type: "" },
    game_config: {
      account,
      accelerate_slot: "slot_14",
      auto_login_until: null,
      battle_tasks: [],
      current_map: "",
      enable_building_arrange: false,
      enable_workshop: true,
      is_auto_battle: false,
      keeping_ap: 0,
      recruit_ignore_robot: false,
      recruit_reserve: 0,
    },
  };
}

describe("useGamesStore Arkhost capacity", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setActivePinia(createPinia());
  });

  test("暂停不再写入游戏配置，业务失败原样返回", async () => {
    const response = { code: 0, data: undefined, message: "pause failed" };
    jest.mocked(apiClient.doGamePause).mockResolvedValue(response);
    await expect(useGamesStore().gameSuspend("G123")).resolves.toEqual(response);
    expect(apiClient.doGamePause).toHaveBeenCalledWith("G123");
    expect(apiClient.doUpdateGameConf).not.toHaveBeenCalled();
  });

  test.each([
    ["缺少 slot", undefined, 0, 0, false],
    ["slot 为 1 且未占用", 1, 0, 0, true],
    ["slot 为 1 且已占满", 1, 0, 1, false],
    ["扩容到 5 后未占满", 5, 0, 4, true],
    ["扩容到 5 后已占满", 5, 0, 5, false],
    ["已有托管超过 slot", 1, 0, 3, false],
    ["管理员不限数量", 0, Permission.SuperAdmin, 5, true],
    ["社区协助者不限数量", 0, Permission.CommunityHelper, 5, true],
  ])("%s", (_name, slot, permission, count, allowed) => {
    jest.mocked(useUserStore).mockReturnValueOnce({
      info: { permission, slot },
    } as unknown as ReturnType<typeof useUserStore>);
    const store = useGamesStore();
    store.updateGameList(Array.from({ length: count }, (_, index) => createGame(`G${index}`)));

    expect(store.canCreateGame).toBe(allowed);
    expect(store.gameList).toHaveLength(count);
  });
});
