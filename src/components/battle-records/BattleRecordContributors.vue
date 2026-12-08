<template>
  <details class="collapse collapse-arrow s-card p-0!" @toggle="toggle">
    <summary class="collapse-title min-h-0 py-4! pr-12! pl-3! md:py-5! md:pl-5!">
      <h2 class="text-xl font-bold">分享贡献榜</h2>
    </summary>
    <div class="collapse-content space-y-3 px-3! pb-4! md:px-5! md:pb-5!">
      <p class="text-sm text-base-content/75">按已发布的录像数排名，不含采用生成的录像。</p>
      <p v-if="loading" role="status" class="text-sm">正在读取贡献榜…</p>
      <p v-else-if="error" role="alert" class="text-sm text-warning">{{ error }} <button type="button" class="btn btn-outline btn-info min-h-11" aria-label="重试贡献榜" @click="load">重试</button></p>
      <template v-else>
        <p v-if="!rows.length" class="text-sm text-base-content/75">暂无分享记录。</p>
        <ol class="space-y-2">
          <li v-for="row in rows" :key="row.rank" class="flex min-w-0 items-center gap-3 rounded-lg bg-base-100 px-3 py-3">
            <span class="w-8 shrink-0 text-center font-bold">{{ row.rank }}</span>
            <img v-if="row.avatar.id" :src="avatarUrl(row.avatar.id)" alt="" class="h-10 w-10 shrink-0 rounded-full object-cover" @error="hideBrokenAvatar" />
            <span class="min-w-0 flex-1 break-words text-sm">{{ row.nickname || '未命名博士' }}</span>
            <span class="shrink-0 text-sm">{{ row.original_count }} 份录像</span>
          </li>
        </ol>
      </template>
      <nav class="flex flex-wrap items-center justify-between gap-2" aria-label="贡献榜分页">
        <button type="button" class="btn btn-outline btn-info min-h-11" :disabled="page <= 1 || loading" aria-label="上一页贡献榜" @click="page--; load()">上一页</button>
        <span class="text-sm">第 {{ page }} 页</span>
        <button type="button" class="btn btn-outline btn-info min-h-11" :disabled="rows.length < BATTLE_RECORD_PAGE_SIZE || loading || !!error" aria-label="下一页贡献榜" @click="page++; load()">下一页</button>
        <button type="button" class="btn btn-outline btn-info min-h-11" :disabled="loading" aria-label="刷新贡献榜" @click="page = 1; load()">刷新</button>
      </nav>
    </div>
  </details>
</template>
<script setup lang="ts">
import { onScopeDispose, ref } from "vue";
import { BattleRecordsApi } from "@/services/battleRecords";
import apiClient from "@/services/apiClient";
import { BATTLE_RECORD_PAGE_SIZE } from "@/services/battleRecords";
import type { BattleRecordContributor } from "@/shared/types/battleRecord";
import { getArkResourceUrl } from "@/utils/resource";
const api = new BattleRecordsApi(apiClient);
const rows = ref<BattleRecordContributor[]>([]), page = ref(1), loading = ref(false), error = ref("");
let request = 0, active = false;
const avatarUrl = (id: string) => getArkResourceUrl(`avatar/DEFAULT/${encodeURIComponent(id.replace(/[@#]/g, "_"))}`);
const hideBrokenAvatar = (event: Event) => { (event.target as HTMLImageElement).hidden = true; };
async function load() {
  const id = ++request; loading.value = true; rows.value = []; error.value = "";
  try { const result = await api.contributors(page.value); if (id === request && active) rows.value = result; }
  catch (cause) { if (id === request && active) error.value = cause instanceof Error ? cause.message : "贡献榜读取失败"; }
  finally { if (id === request && active) loading.value = false; }
}
function toggle(event: Event) {
  active = (event.target as HTMLDetailsElement).open;
  if (active) void load(); else { request++; loading.value = false; }
}
onScopeDispose(() => { active = false; request++; });
</script>
