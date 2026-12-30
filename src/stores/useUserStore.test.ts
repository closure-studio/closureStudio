jest.mock("@/services/apiClient", () => ({
  __esModule: true,
  default: { setJWT: jest.fn() },
}));
jest.mock("@/services/authClient", () => ({
  __esModule: true,
  default: { setJWT: jest.fn(), refresh: jest.fn() },
}));

import { createPinia, setActivePinia } from "pinia";
import authClient from "@/services/authClient";
import { useUserStore } from "./useUserStore";

const createToken = (slot: number) => `header.${btoa(JSON.stringify({ slot }))}.sign`;
const success = (token: string) => ({ code: 1, data: { token }, message: "" });

describe("refreshToken", () => {
  beforeEach(() => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    setActivePinia(createPinia());
    useUserStore().login(createToken(1));
  });
  afterEach(() => jest.restoreAllMocks());

  test("刷新后使用新 token 的 slot", async () => {
    jest.mocked(authClient.refresh).mockResolvedValue(success(createToken(5)));
    await useUserStore().refreshToken();
    expect(useUserStore().info.slot).toBe(5);
    expect(useUserStore().token).toBe(createToken(5));
  });

  test.each([
    ["请求失败", () => Promise.reject(new Error("network"))],
    ["业务失败", () => Promise.resolve({ ...success(createToken(5)), code: 0 })],
    ["token 无法解析", () => Promise.resolve(success("bad"))],
  ])("%s时保留旧 token", async (_name, refresh) => {
    jest.mocked(authClient.refresh).mockImplementation(refresh);
    await useUserStore().refreshToken();
    expect(useUserStore().token).toBe(createToken(1));
    expect(useUserStore().info.slot).toBe(1);
  });

  test("等待期间退出登录时不会重新登录", async () => {
    jest.mocked(authClient.refresh).mockImplementation(async () => {
      useUserStore().logout();
      return success(createToken(5));
    });
    await useUserStore().refreshToken();
    expect(useUserStore().isLogin).toBe(false);
  });
});
