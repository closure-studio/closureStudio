<template>
  <div class="mx-auto w-full max-w-4xl space-y-4 pb-6">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-bold">作业中心</h1>
    </header>
    <nav class="tabs tabs-border flex flex-wrap gap-x-2" aria-label="作业中心分区">
      <button v-for="item in sections" :key="item.key" type="button" class="tab h-auto min-h-11 whitespace-nowrap px-3 py-2 disabled:opacity-40" :class="section === item.key ? 'tab-active font-bold text-info' : ''" :aria-pressed="section === item.key" :disabled="busy" @click="section = item.key">{{ item.label }}</button>
    </nav>
    <section
      v-if="upcoming"
      :aria-label="upcoming.title"
      class="s-card space-y-3"
    >
      <span class="badge badge-ghost">尚未开放</span>
      <p class="text-sm text-base-content/75">{{ upcoming.description }}</p>
      <button type="button" class="btn btn-outline btn-info min-h-11" disabled>
        {{ upcoming.action }}
      </button>
    </section>
    <section
      class="s-card space-y-3"
      aria-label="筛选条件"
      v-show="section === 'browse' || section === 'tasks'"
    >
      <div v-if="section === 'browse'" class="relative isolate grid w-full max-w-md grid-cols-3 rounded-field bg-base-200 p-1" aria-label="录像分类">
        <span class="category-indicator pointer-events-none absolute inset-y-1 left-1 rounded-field bg-info" aria-hidden="true" :style="{ transform: `translateX(${categories.findIndex(item => item.key === category) * 100}%)` }" />
        <button v-for="item in categories" :key="item.key" type="button" class="btn btn-ghost btn-sm relative min-h-11 min-w-0 whitespace-nowrap px-1 sm:px-3" :class="category === item.key ? 'bg-transparent! font-bold text-info-content' : 'font-normal text-info'" :aria-pressed="category === item.key" :disabled="busy" @click="category = item.key">{{ item.label }}</button>
      </div>
      <div class="grid gap-3 md:grid-cols-2">
        <label class="flex min-w-0 flex-col gap-1 text-sm">
          <span>{{
            section === 'tasks' || tab === "mine" ? "托管账号" : "练度参考账号"
          }}</span>
          <select
            v-model="account"
            class="select min-h-11 w-full"
            :disabled="accountsLoading"
          >
            <option value="">
              {{ section !== 'tasks' && tab === "mine" ? "全部账号" : "选择托管账号" }}
            </option>
            <option
              v-for="game in gamesStore.gameList"
              :key="game.status.account"
              :value="game.status.account"
            >
              {{ game.status.nick_name || game.status.account }} ·
              {{ game.status.account }}
            </option>
          </select>
        </label>
        <form v-show="section === 'browse'" class="min-w-0" @submit.prevent="applyStage">
          <label for="battle-stage-search" class="mb-1 block text-sm"
            >关卡名称 / 代号</label
          >
          <div class="flex gap-2">
            <input
              id="battle-stage-search"
              v-model="stageKeyword"
              type="search"
              class="input min-h-11 w-full min-w-0"
              placeholder="输入后选择关卡，或按回车确认"
              @input="stageError = ''"
            />
          </div>
        </form>
      </div>
      <div v-if="section === 'browse' && stageOptions.length" class="flex flex-wrap gap-2">
        <button
          v-for="option in stageOptions"
          :key="option.id"
          type="button"
          class="btn btn-outline btn-info btn-sm min-h-11 max-w-full whitespace-normal text-left"
          @click="selectStage(option.id)"
        >
          {{ option.label }}
        </button>
      </div>
      <p v-if="stageError" role="alert" class="text-sm text-warning">
        {{ stageError }}
      </p>
      <div v-if="section === 'browse' && stage" class="flex flex-wrap items-center gap-2 text-sm">
        <span class="break-all">当前关卡：{{ stageTitle(stage) }}</span>
        <button
          type="button"
          class="btn btn-ghost btn-sm min-h-11"
          @click="clearStage"
        >
          清除关卡
        </button>
      </div>
      <p v-if="accountsError" role="alert" class="text-sm text-warning">
        {{ accountsError }}
        <button
          type="button"
          class="btn btn-ghost btn-sm min-h-11"
          @click="loadAccounts"
        >
          重试加载账号
        </button>
      </p>
      <p v-if="boxLoading" role="status" class="text-sm text-base-content/75">
        正在读取账号干员信息…
      </p>
      <p v-if="boxError" role="alert" class="text-sm text-warning">
        {{ boxError }}
        <button
          type="button"
          class="btn btn-ghost btn-sm min-h-11"
          @click="reloadBox"
        >
          重试
        </button>
      </p>
    </section>
    <BattleRecordContributors v-if="section === 'contributors'" />
    <BattleRecordRecommendations v-if="section === 'browse' && tab === 'published' && discovery === 'recommended'" :account="account" :stage="stage" :chars="chars" v-model:hide-shortages="hideShortages" :stage-title="stageTitle" :char-title="charTitle" :can-adopt="canAdopt" :busy="busy || adoptions.busy.value || !adoptions.ready.value" @adopt="adoptionTarget = $event" />
    <BattleRecordRecovery v-if="canAdopt && section === 'tasks'" :account="account" :stage-title="stageTitle" />
    <section v-if="canAdopt && section === 'tasks'" aria-label="采用记录" class="s-card space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-xl font-bold">采用记录</h2>
        <button type="button" class="btn btn-outline btn-info min-h-11" :disabled="!account || adoptions.loading.value || adoptions.busy.value" aria-label="刷新采用结果" @click="adoptions.reload">刷新</button>
      </div>
      <p v-if="!account" class="text-sm text-base-content/75">请先选择托管账号。</p>
      <p v-if="adoptions.notice.value" role="status" class="break-words text-sm">{{ adoptions.notice.value }}</p>
      <p v-if="adoptions.error.value && !adoptionTarget" role="alert" class="break-words text-sm text-warning">{{ adoptions.error.value }}</p>
      <p v-if="adoptions.loading.value && !(adoptions.ready.value && adoptions.rows.value.length)" role="status" class="text-sm">正在查询采用记录…</p>
      <template v-else-if="adoptions.ready.value">
        <p v-if="!adoptions.rows.value.length" class="text-sm text-base-content/75">这一页暂无采用记录。</p>
        <ul class="space-y-3">
          <li v-for="result in adoptions.rows.value" :key="result.adoption_id" class="space-y-1 rounded-lg bg-base-100 px-3 py-3 text-sm">
            <p class="break-words font-medium">{{ stageTitle(result.stage_id) }} · {{ ADOPTION_STATE_LABELS[result.status] }}</p>
            <p v-if="result.reason" class="break-words text-warning">{{ ADOPTION_REASON_LABELS[result.reason] || `失败原因：${result.reason}` }}</p>
            <p v-if="result.game_settled && result.status !== 'succeeded'" class="text-warning">游戏已结算，但新代理尚未确认，请勿再次开打。</p>
            <button v-if="result.status === 'queued'" type="button" class="btn btn-outline btn-warning min-h-11" :disabled="adoptions.busy.value" @click="adoptions.cancel(result)">取消任务</button>
          </li>
        </ul>
        <nav class="flex flex-wrap items-center justify-between gap-2" aria-label="采用记录分页">
          <button type="button" class="btn btn-outline btn-info min-h-11" :disabled="adoptions.page.value <= 1 || adoptions.busy.value" aria-label="上一页采用记录" @click="adoptions.page.value--">上一页</button>
          <span class="text-sm">第 {{ adoptions.page.value }} 页</span>
          <button type="button" class="btn btn-outline btn-info min-h-11" :disabled="!adoptions.hasNext.value || adoptions.busy.value" aria-label="下一页采用记录" @click="adoptions.page.value++">下一页</button>
        </nav>
      </template>
    </section>
    <p v-if="section === 'browse' && notice" role="status" class="text-sm">
      {{ notice }}
    </p>
    <p
      v-if="section === 'browse' && actionError && !editing"
      role="alert"
      class="text-sm text-error"
    >
      {{ actionError }}
    </p>
    <section v-if="section === 'browse' && (tab === 'mine' || discovery === 'latest')" class="space-y-3" aria-label="录像列表">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <label class="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
        <input v-model="hideShortages" type="checkbox" class="checkbox checkbox-sm" :disabled="!chars" />
        隐藏练度不足的录像
      </label>
      <button type="button" class="btn btn-outline btn-info btn-sm ml-auto min-h-11" :disabled="loading || busy" @click="reload">刷新录像</button>
    </div>
    <div
      v-if="loading"
      role="status"
      class="flex min-h-40 items-center justify-center gap-3"
    >
      <span class="loading loading-spinner" aria-hidden="true" />正在加载录像…
    </div>
    <div v-else-if="error" role="alert" class="s-card">
      <p class="break-words text-error">{{ error }}</p>
      <button
        type="button"
        class="btn btn-outline btn-info mt-3 min-h-11"
        @click="reload"
      >
        重新加载
      </button>
    </div>
    <template v-else>
      <div
        v-if="!visibleRows.length"
        class="s-card text-center text-base-content/75"
      >
        {{
          rows.length
            ? "本页录像已隐藏，可取消筛选或翻页。"
            : page > 1
              ? "这一页没有更多录像，请返回上一页。"
              : tab === "mine"
                ? "暂无录像，托管作战后可在此查看。"
                : "暂无符合条件的已发布录像。"
        }}
      </div>
      <BattleRecordCard
        v-for="item in visibleRows"
        :key="item.record.replay_hash"
        :record="item.record"
        :stage-name="stageTitle(item.record.stage_id)"
        :char-name="charTitle"
        :comparison="item.comparison"
        :has-box="!!chars"
        :chars="chars"
        :busy="busy"
        @edit="edit"
        @publication="requestPublication"
      >
        <template v-if="canAdopt" #actions>
          <button type="button" class="btn btn-outline btn-info btn-sm min-h-11 whitespace-nowrap px-1 sm:px-2" :disabled="!adoptions.ready.value || adoptions.busy.value || busy" @click="adoptionTarget = item.record">采用此录像</button>
        </template>
      </BattleRecordCard>
      <nav
        class="flex flex-wrap items-center justify-between gap-3"
        aria-label="录像分页"
      >
        <button
          type="button"
          class="btn btn-outline btn-info min-h-11"
          :disabled="page <= 1 || busy"
          @click="page--"
        >
          上一页
        </button>
        <span class="text-sm text-base-content/75"
          >第 {{ page }} 页 · 本页 {{ rows.length }} 条</span
        >
        <button
          type="button"
          class="btn btn-outline btn-info min-h-11"
          :disabled="!hasNext || busy"
          @click="page++"
        >
          下一页
        </button>
      </nav>
    </template>
    </section>
    <AdaptiveDialog v-model:open="adoptionOpen" title="确认采用录像">
      <div class="space-y-4 p-4 md:p-6">
        <p class="break-all text-sm">目标账号：{{ account }} · {{ adoptionTarget ? stageTitle(adoptionTarget.stage_id) : '' }}</p>
        <ul class="list-inside list-disc space-y-2 text-sm">
          <li>仅限已三星通关的关卡，不保证本次三星。</li>
          <li>可能替换第一编队和编队名、覆盖原代理，并按托管设置消耗理智及恢复道具。</li>
          <li>已开始的作战无法撤销；结果待确认时不会自动重试。</li>
        </ul>
        <p v-if="adoptionComparison" class="text-sm text-warning">{{ adoptionComparison.shortages.length ? adoptionComparison.shortages.join('；') : '未发现练度不足。' }} {{ adoptionComparison.unknowns.join('；') }}</p>
        <p v-if="adoptions.error.value" role="alert" class="break-words text-sm text-error">{{ adoptions.error.value }}</p>
        <div class="flex flex-wrap justify-end gap-2">
          <button type="button" class="btn btn-ghost min-h-11" :disabled="adoptions.busy.value" @click="adoptionOpen = false">暂不采用</button>
          <button type="button" class="btn btn-info min-h-11" :disabled="!adoptions.ready.value || adoptions.busy.value" @click="confirmAdoption">{{ adoptions.busy.value ? '提交中…' : '确认采用' }}</button>
        </div>
      </div>
    </AdaptiveDialog>
    <AdaptiveDialog v-model:open="editorOpen" title="编辑录像信息">
      <form class="space-y-4 p-4 md:p-6" @submit.prevent="save">
        <label class="flex flex-col gap-1 text-sm"
          ><span>名称（最多 30 字）</span
          ><input
            v-model="draft.name"
            class="input min-h-11 w-full"
            :disabled="busy"
        /></label>
        <label class="flex flex-col gap-1 text-sm"
          ><span>描述（最多 300 字）</span
          ><textarea
            v-model="draft.description"
            class="textarea min-h-32 w-full"
            :disabled="busy"
          />
        </label>
        <p class="text-xs text-base-content/75">
          可留空，不影响录像内容。
        </p>
        <p
          v-if="actionError"
          role="alert"
          class="break-words text-sm text-error"
        >
          {{ actionError }}
        </p>
        <div class="flex justify-end gap-2">
          <button
            type="button"
            class="btn btn-ghost min-h-11"
            :disabled="busy"
            @click="editorOpen = false"
          >
            取消</button
          ><button type="submit" class="btn btn-info min-h-11" :disabled="busy">
            <span
              v-if="busy"
              class="loading loading-spinner loading-xs"
              aria-hidden="true"
            />{{ busy ? "保存中…" : "保存" }}
          </button>
        </div>
      </form>
    </AdaptiveDialog>
    <AdaptiveDialog
      v-model:open="publicationOpen"
      :title="publication?.published ? '发布录像' : '撤回发布'"
    >
      <div class="space-y-4 p-4 md:p-6">
        <p class="text-sm">
          {{
            publication?.published
              ? "发布后，其他用户可看到录像名称、描述、编队，以及你的昵称和头像。"
              : "撤回后不再公开，原录像保留，已有采用不受影响。"
          }}
        </p>
        <div class="flex justify-end gap-2">
          <button
            type="button"
            class="btn btn-ghost min-h-11"
            :disabled="busy"
            @click="publicationOpen = false"
          >
            取消</button
          ><button
            type="button"
            class="btn btn-info min-h-11"
            :disabled="busy"
            @click="confirmPublication"
          >
            确认
          </button>
        </div>
      </div>
    </AdaptiveDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useUserStore } from "@/stores/useUserStore";
import { canAccessSystemAdmin } from "@/utils/permission";
import { useBattleRecordAdoptions } from "@/composables/useBattleRecordAdoptions";
import { ADOPTION_STATE_LABELS, ADOPTION_REASON_LABELS } from "@/shared/types/battleRecord";
import { useGamesStore } from "@/stores/useGamesStore";
import apiClient from "@/services/apiClient";
import { assets } from "@/services/assets";
import { BattleRecordsApi } from "@/services/battleRecords";
import { useBattleRecords } from "@/composables/useBattleRecords";
import { compareBattleRecord } from "@/utils/battleRecordCompatibility";
import type {
  BattleRecord,
} from "@/shared/types/battleRecord";
import BattleRecordCard from "@/components/battle-records/BattleRecordCard.vue";
import BattleRecordRecommendations from "@/components/battle-records/BattleRecordRecommendations.vue";
import BattleRecordContributors from "@/components/battle-records/BattleRecordContributors.vue";
import BattleRecordRecovery from "@/components/battle-records/BattleRecordRecovery.vue";
import AdaptiveDialog from "@/shared/components/overlay/AdaptiveDialog.vue";

const gamesStore = useGamesStore();
const {
  tab,
  account,
  stage,
  page,
  rows,
  loading,
  error,
  chars,
  boxLoading,
  boxError,
  busy,
  actionError,
  notice,
  editing,
  draft,
  hasNext,
  reload,
  reloadBox,
  edit,
  save,
  setPublished,
} = useBattleRecords(new BattleRecordsApi(apiClient));
const user = useUserStore();
const canAdopt = computed(() => user.isLogin && canAccessSystemAdmin(user.info.permission));
const section = ref<'browse' | 'tasks' | 'contributors' | 'collections' | 'progression'>('browse');
const discovery = ref<'recommended' | 'latest'>('recommended');
const sections = computed(() => [
  { key: 'browse' as const, label: '浏览录像' },
  ...(canAdopt.value ? [{ key: 'tasks' as const, label: '账号任务' }] : []),
  { key: 'collections' as const, label: '作业合集' },
  { key: 'progression' as const, label: '自动推图' },
  { key: 'contributors' as const, label: '贡献榜' },
]);
const upcoming = computed(() => {
  if (section.value === 'collections') return {
    title: '作业合集',
    description: '把多关作业整理在一起，方便查找与分享。',
    action: '选择合集',
  };
  if (section.value === 'progression') return {
    title: '自动推图',
    description: '按关卡顺序查找作业，推进尚未通关的关卡。',
    action: '开始推图',
  };
  return null;
});
watch(canAdopt, (allowed) => { if (!allowed && section.value === 'tasks') section.value = 'browse'; });
watch(section, () => { adoptionTarget.value = null; publication.value = null; editing.value = null; });
const visible = ref(!document.hidden);
const onVisibility = () => { visible.value = !document.hidden; };
const adoptions = useBattleRecordAdoptions(new BattleRecordsApi(apiClient), account, canAdopt, visible, computed(() => user.info.uuid));
const adoptionTarget = ref<BattleRecord | null>(null);
const adoptionOpen = computed({
  get: () => adoptionTarget.value !== null,
  set: (open) => { if (!open && !adoptions.busy.value) adoptionTarget.value = null; },
});
const adoptionComparison = computed(() => adoptionTarget.value ? compareBattleRecord(adoptionTarget.value.squad, chars.value, charTitle) : null);
watch([account, canAdopt, tab, discovery, stage, page], () => { adoptionTarget.value = null; publication.value = null; });
async function confirmAdoption() {
  if (!adoptionTarget.value) return;
  await adoptions.submit(adoptionTarget.value.replay_hash);
  if (adoptions.notice.value) adoptionTarget.value = null;
}
const categories = [
  { key: 'recommended' as const, label: '适合我的作业' },
  { key: 'latest' as const, label: '最新分享' },
  { key: 'mine' as const, label: '我的录像' },
];
const category = computed({
  get: () => tab.value === 'mine' ? 'mine' : discovery.value,
  set: (value: 'mine' | 'recommended' | 'latest') => {
    if (value !== 'mine') discovery.value = value;
    tab.value = value === 'mine' ? 'mine' : 'published';
  },
});
const hideShortages = ref(false);
const stageKeyword = ref("");
const stageError = ref("");
const accountsError = ref("");
const accountsLoading = ref(false);
const publication = ref<{ record: BattleRecord; published: boolean } | null>(
  null,
);
const publicationOpen = computed({
  get: () => publication.value !== null,
  set: (open) => {
    if (!open && !busy.value) publication.value = null;
  },
});
const editorOpen = computed({
  get: () => editing.value !== null,
  set: (open) => {
    if (!open && !busy.value) editing.value = null;
  },
});
const charTitle = (id: string) =>
  assets.value.getCharName(id) === "未知干员"
    ? id
    : assets.value.getCharName(id);
const stageTitle = (id: string) =>
  assets.value.getStageName(id) === "未知关卡"
    ? id
    : assets.value.getStageName(id);
const stageOptions = computed(() =>
  Object.entries(assets.value.filteredStages(stageKeyword.value)).map(
    ([id, value]) => ({ id, label: `${value.code} ${value.name}` }),
  ),
);
const visibleRows = computed(() =>
  rows.value
    .map((record) => ({
      record,
      comparison: compareBattleRecord(record.squad, chars.value, charTitle),
    }))
    .filter(
      (item) =>
        !hideShortages.value ||
        !chars.value ||
        item.comparison.status !== "insufficient",
    ),
);

function selectStage(id: string) {
  stage.value = id;
  stageKeyword.value = "";
  stageError.value = "";
}
function clearStage() {
  stage.value = "";
  stageKeyword.value = "";
  stageError.value = "";
}
function applyStage() {
  if (!stageKeyword.value.trim()) {
    clearStage();
    return;
  }
  if (stageOptions.value.length === 1) selectStage(stageOptions.value[0].id);
  else
    stageError.value = stageOptions.value.length
      ? "请选择下方的具体关卡"
      : "未找到关卡，请检查名称或等待关卡数据加载";
}
function requestPublication(record: BattleRecord, published: boolean) {
  if (!busy.value) publication.value = { record, published };
}
async function confirmPublication() {
  const target = publication.value;
  if (!target || busy.value) return;
  publication.value = null;
  await setPublished(target.record, target.published);
}
async function loadAccounts() {
  accountsLoading.value = true;
  accountsError.value = "";
  try {
    if (!(await gamesStore.queryGameList()))
      accountsError.value = "账号列表加载失败";
  } catch {
    accountsError.value = "账号列表加载失败";
  } finally {
    accountsLoading.value = false;
  }
}
watch(
  () => gamesStore.gameList.map((game) => game.status.account),
  (accounts) => {
    if (account.value && !accounts.includes(account.value)) account.value = "";
  },
);
onMounted(() => {
  document.addEventListener("visibilitychange", onVisibility);
  if (!gamesStore.gameList.length) void loadAccounts();
});
onUnmounted(() => document.removeEventListener("visibilitychange", onVisibility));
</script>

<style scoped>
/* Keep touch targets above the legacy global 40px small-button height. */
.btn-sm {
  min-height: 2.75rem;
}
.tab:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: -2px;
}
.category-indicator {
  width: calc((100% - 0.5rem) / 3);
  transition: transform 180ms ease;
}
@media (prefers-reduced-motion: reduce) {
  .category-indicator {
    transition: none;
  }
}
</style>
