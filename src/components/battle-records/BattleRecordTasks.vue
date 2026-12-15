<template>
  <div
    class="space-y-4 max-lg:[&>section]:p-3! md:max-lg:grid md:max-lg:grid-cols-2 md:max-lg:items-start md:max-lg:gap-3 md:max-lg:space-y-0"
  >
    <section class="s-card col-span-full space-y-3" aria-label="作战队列">
      <label class="flex max-w-md flex-col gap-1 text-sm">
        <span>托管账号</span>
        <select
          v-model="account"
          class="select min-h-11 w-full"
          :disabled="accountsLoading"
        >
          <option value="">选择托管账号</option>
          <option
            v-for="game in games"
            :key="game.status.account"
            :value="game.status.account"
          >
            {{ game.status.nick_name || game.status.account }} ·
            {{ game.status.account }}
          </option>
        </select>
      </label>
      <p v-if="accountsError" role="alert" class="text-sm text-warning">
        {{ accountsError }}
        <button
          class="btn btn-ghost min-h-11"
          @click="$emit('reload-accounts')"
        >
          重试加载账号
        </button>
      </p>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="text-sm text-base-content/75">
          查看托管账号将要使用的录像和循环作战任务。顺序与托管设置一致，任务消失不代表执行成功。
        </p>
        <button
          class="btn btn-outline btn-info min-h-11"
          :disabled="!account || loading || logsLoading"
          @click="refresh"
        >
          刷新任务与日志
        </button>
      </div>
    </section>
    <section
      class="s-card min-w-0 space-y-3 last:col-span-full"
      aria-label="当前队列"
    >
      <h2 class="text-lg font-bold">当前队列</h2>
      <p v-if="!account" role="status" class="text-sm">请先选择托管账号。</p>
      <p v-else-if="loading" role="status" class="text-sm">正在读取作战队列…</p>
      <p v-else-if="error" role="alert" class="text-sm text-warning">
        {{ error }}
        <button class="btn btn-ghost min-h-11" @click="reload">
          重试读取任务
        </button>
      </p>
      <p v-else-if="!tasks.length" role="status" class="text-sm">
        当前没有排队任务。可前往浏览录像选择作业；已执行结果请核对日志。
      </p>
      <ol v-else class="space-y-3">
        <li
          v-for="(task, index) in tasks"
          :key="index"
          class="rounded-box border border-base-content/15 p-3"
        >
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div class="min-w-0 flex-1">
              <h3 class="break-words font-medium">
                {{ index + 1 }}. {{ stageTitle(task.stage_id) }}
              </h3>
              <p class="mt-1 text-sm text-base-content/75">
                {{
                  task.mode === "ADOPT"
                    ? "使用录像 · 队列中"
                    : "循环作战 · 队列中"
                }}
              </p>
            </div>
            <button
              class="btn btn-outline btn-info min-h-11"
              @click="$emit('recommend', task.stage_id)"
            >
              查找此关作业
            </button>
          </div>
          <details
            v-if="task.replay_hash"
            class="mt-2 text-xs text-base-content/75"
          >
            <summary class="min-h-11 cursor-pointer py-3">来源录像标识</summary>
            <p class="break-all">{{ task.replay_hash }}</p>
          </details>
        </li>
      </ol>
    </section>
    <section
      v-if="account"
      class="s-card min-w-0 space-y-3"
      aria-label="账号日志"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-lg font-bold">账号日志</h2>
        <button
          class="btn btn-ghost min-h-11"
          :disabled="logsLoading"
          @click="loadLogs(true)"
        >
          刷新日志
        </button>
      </div>
      <p class="text-xs text-base-content/75">
        请结合官方客户端核对。日志不代表每次使用的结果，不会据此自动重试或换源。
      </p>
      <p v-if="logsError" role="alert" class="text-sm text-warning">
        {{ logsError }}
        <button
          class="btn btn-ghost min-h-11"
          @click="loadLogs(logs.length === 0)"
        >
          重试读取日志
        </button>
      </p>
      <p v-if="logsLoading && !logs.length" role="status" class="text-sm">
        正在读取账号日志…
      </p>
      <p v-else-if="!logsError && !logs.length" role="status" class="text-sm">
        暂无账号日志。
      </p>
      <LogsPanel
        v-if="logs.length"
        :logs="logs"
        :has-more="hasMore"
        :is-loading="logsLoading"
        @load-more="loadLogs()"
      />
    </section>
  </div>
</template>

<script setup lang="ts">
import { toRef } from "vue";
import type { ApiGameGame } from "@/shared/types/api";
import apiClient from "@/services/apiClient";
import { BattleRecordsApi } from "@/services/battleRecords";
import { useBattleRecordTasks } from "@/composables/useBattleRecordTasks";
import LogsPanel from "@/components/dashboard/game/LogsPanel.vue";

const props = defineProps<{
  games: ApiGameGame[];
  accountsLoading: boolean;
  accountsError: string;
  stageTitle: (id: string) => string;
}>();
const account = defineModel<string>("account", { required: true });
defineEmits<{ recommend: [stage: string]; "reload-accounts": [] }>();
const games = toRef(props, "games");
const {
  tasks,
  logs,
  loading,
  logsLoading,
  error,
  logsError,
  hasMore,
  reload,
  loadLogs,
  refresh,
} = useBattleRecordTasks(new BattleRecordsApi(apiClient), account);
</script>

<style scoped>
:deep(.btn) {
  min-height: 2.75rem;
}
:deep(td:last-child) {
  overflow-wrap: anywhere;
}
</style>
