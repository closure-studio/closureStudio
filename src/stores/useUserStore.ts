import { computed, ref } from "vue";
import { defineStore } from "pinia";
import type { ApiUserInfo } from "@/shared/types/api";
import apiClient from "@/services/apiClient";
import authClient from "@/services/authClient";
import { API_RESPONSE_CODE } from "@/constants/api";
import { Permission } from "@/constants/auth";
import { hasPermission } from "@/utils/permission";
import { decodeJwtPayload } from "@/utils/jwt";

interface UserState {
  isLogin: boolean;
  Token: string;
  Info: ApiUserInfo;
}

const initialUserState = (): UserState => ({
  isLogin: false,
  Token: "",
  Info: {
    createdAt: 0,
    uuid: "",
    email: "",
    permission: 0,
    status: -1,
    isAdmin: false,
    exp: 0,
    slot: 0,
  },
});

export const useUserStore = defineStore("user", () => {
  const user = ref<UserState>(initialUserState());

  const isLogin = computed(() => user.value.isLogin);
  const token = computed(() => user.value.Token);
  const info = computed(() => user.value.Info);
  const isAdmin = computed(() => hasPermission(user.value.Info.permission, Permission.SuperAdmin));

  function login(tokenValue: string) {
    const info = decodeJwtPayload<ApiUserInfo>(tokenValue);
    user.value.isLogin = true;
    user.value.Token = tokenValue;
    user.value.Info = info;

    apiClient.setJWT(tokenValue);
    authClient.setJWT(tokenValue);
  }

  // 权限和槽位写在 token 里，刷新后才能拿到最新值；失败时继续使用旧 token。
  async function refreshToken() {
    const oldToken = user.value.Token;
    try {
      const response = await authClient.refresh();
      // 等待期间可能已退出或切换账号，不能覆盖。
      if (response.code === API_RESPONSE_CODE.SUCCESS && user.value.Token === oldToken) {
        login(response.data.token);
      }
    } catch (error) {
      console.error("Error during refreshToken:", error);
    }
  }

  function logout() {
    user.value = initialUserState();
  }

  return {
    user,
    isLogin,
    token,
    info,
    isAdmin,
    login,
    refreshToken,
    logout,
  };
});
