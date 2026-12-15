<template>
  <fieldset class="min-w-0 space-y-2 text-sm" :disabled="disabled">
    <legend class="mb-2 font-semibold">
      {{ tab === "published" ? "练度参考账号" : "选择账号" }}
    </legend>
    <div
      v-if="!tab && games.gameList.length <= 6"
      class="grid grid-cols-2 gap-2 sm:grid-cols-3"
    >
      <button
        v-for="{ status } in games.gameList"
        :key="status.account"
        type="button"
        class="min-h-11 cursor-pointer rounded-xl border p-2 text-left disabled:opacity-60"
        :class="
          status.account === account
            ? 'border-info bg-info/10 text-info'
            : 'border-base-content/15'
        "
        :aria-pressed="status.account === account"
        @click="account = status.account"
      >
        <strong class="block truncate">{{
          status.nick_name || "未命名博士"
        }}</strong>
        <span class="block break-all text-xs">{{ status.account }}</span>
      </button>
    </div>
    <select
      v-else
      v-model="account"
      class="select min-h-11 w-full min-w-0"
      aria-label="选择账号"
    >
      <option value="">{{ tab === "mine" ? "全部账号" : "请选择账号" }}</option>
      <option
        v-for="{ status } in games.gameList"
        :key="status.account"
        :value="status.account"
      >
        {{ status.nick_name || "未命名博士" }} · {{ status.account }}
      </option>
    </select>
    <div
      v-if="loading"
      role="status"
      aria-label="正在加载账号信息"
      class="skeleton h-5 w-3/4"
    />
    <p
      v-else-if="error"
      role="alert"
      class="flex items-center gap-2 break-all text-warning"
    >
      <Icon
        icon="mdi-alert-circle-outline"
        class="size-5 shrink-0"
        aria-hidden="true"
      />{{ error }}
      <button
        type="button"
        class="btn btn-ghost ml-auto min-h-11"
        @click="$emit('retry')"
      >
        重试
      </button>
    </p>
    <p v-else-if="!games.gameList.length" class="flex items-center gap-2">
      <Icon icon="mdi-account-off-outline" aria-hidden="true" />暂无可用账号
    </p>
  </fieldset>
</template>
<script setup lang="ts">
import { Icon } from "@iconify/vue";
import { useGamesStore } from "@/stores/useGamesStore";
import type { BattleRecordTab } from "@/shared/types/battleRecord";
const games = useGamesStore();
const account = defineModel<string>({ required: true });
defineProps<{
  tab?: BattleRecordTab;
  disabled: boolean;
  loading: boolean;
  error: string;
}>();
defineEmits<{ retry: [] }>();
</script>
