<template>
  <div
    class="record-center mx-auto w-full max-w-7xl pb-6 max-lg:grid max-lg:grid-cols-[auto_minmax(0,1fr)] max-lg:items-center max-lg:gap-2 lg:space-y-4"
  >
    <h1 class="text-lg font-bold sm:text-2xl">作业中心</h1>
    <div class="contents lg:flex lg:items-start lg:gap-4">
      <nav
        class="s-pro menu menu-horizontal w-full flex-nowrap rounded-box font-bold shadow-md max-lg:col-span-full max-lg:p-1 lg:menu-vertical lg:w-40 lg:shrink-0"
        aria-label="作业中心分区"
      >
        <button
          v-for="item in sections"
          :key="item.key"
          type="button"
          class="flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-field px-3 py-2 hover:bg-white/5 disabled:opacity-40"
          :class="{ 'text-info': section === item.key }"
          :aria-pressed="section === item.key"
          :disabled="busy"
          @click="
            section = item.key;
            if (item.key === 'browse') switchList('published');
          "
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            class="size-4 fill-current"
          >
            <path v-if="item.key === 'browse'" d="M5 3v10l8-5z" />
            <path
              v-else
              d="M1 2h3v3H1zm5 0h9v3H6zM1 7h3v3H1zm5 0h9v3H6zM1 12h3v3H1zm5 0h9v3H6z"
            />
          </svg>
          {{ item.label }}
        </button>
      </nav>
      <div
        class="col-span-full min-w-0 grow space-y-2 lg:space-y-3"
        :class="{ 's-card browse-panel': section === 'browse' }"
      >
        <BattleRecordContributors
          v-if="section === 'contributors'"
          :stage-title="stageTitle"
          :char-title="charTitle"
          @browse-stage="browseStage"
          @collect="addToCollection"
        />
        <BattleRecordCollection
          v-else-if="section === 'collections'"
          v-model:collection="collection"
          v-model:account="account"
          :accounts="
            gamesStore.gameList.map((game) => ({
              account: game.status.account,
              label: `${game.status.nick_name || '未命名博士'} · ${game.status.account}`,
            }))
          "
          :chars="chars"
          :can-adopt="canAdopt"
          :busy="busy"
          :box-loading="boxLoading"
          :box-error="boxError"
          :stage-title="stageTitle"
          :char-title="charTitle"
          @adopt="adoptionTarget = $event"
          @recommend="recommendStage"
        />
        <BattleRecordTasks
          v-else-if="section === 'tasks'"
          v-model:account="account"
          :games="gamesStore.gameList"
          :accounts-loading="accountsLoading"
          :accounts-error="accountsError"
          :stage-title="stageTitle"
          @reload-accounts="loadAccounts"
          @recommend="recommendStage"
        />
        <section
          v-else-if="upcoming"
          :aria-label="upcoming.title"
          class="s-card space-y-3"
        >
          <span class="badge badge-ghost">尚未开放</span>
          <p class="text-sm text-base-content/75">{{ upcoming.description }}</p>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="action in upcoming.actions"
              :key="action"
              type="button"
              class="btn btn-outline btn-info min-h-11"
              disabled
            >
              {{ action }}
            </button>
          </div>
        </section>
        <template v-else-if="section === 'browse'">
          <section
            class="record-filters space-y-2 lg:space-y-3"
            aria-label="筛选条件"
          >
            <div
              class="record-tabs flex gap-2 border-b border-base-content/10"
              aria-label="录像分类"
            >
              <button
                v-for="item in categories"
                :key="item.key"
                type="button"
                class="min-h-11 cursor-pointer border-b-[3px] px-2 disabled:opacity-50"
                :class="
                  tab === item.key
                    ? 'border-info font-bold text-info'
                    : 'border-transparent'
                "
                :aria-pressed="tab === item.key"
                :disabled="busy"
                @click="switchList(item.key)"
              >
                {{ item.label }}
              </button>
            </div>
            <div
              v-if="tab === 'mine'"
              class="flex flex-wrap items-center justify-between gap-x-2 text-sm"
            >
              <span>托管作战成功结算后，系统自动保存符合条件的代理录像。</span>
              <button
                class="btn btn-ghost btn-sm text-info"
                @click="guideOpen = true"
              >
                如何获取录像？
              </button>
            </div>
            <div class="flex items-center gap-1 sm:gap-3">
              <form class="min-w-0 grow" @submit.prevent="applyStage">
                <label for="battle-stage-search" class="sr-only"
                  >关卡名称 / 代号</label
                >
                <input
                  id="battle-stage-search"
                  v-model="stageKeyword"
                  type="search"
                  class="input min-h-11 w-full min-w-0 max-md:px-2"
                  placeholder="搜索关卡名称或代号"
                  @input="stageError = ''"
                />
              </form>
              <button
                class="btn btn-ghost btn-sm px-2"
                :class="{ 'text-info': filters || account }"
                :aria-expanded="filters"
                @click="filters = !filters"
              >
                筛选{{ account ? " · 1" : "" }}
              </button>
              <button
                v-if="category !== 'recommended'"
                class="btn btn-ghost btn-sm px-2"
                :disabled="loading || busy"
                @click="reload"
              >
                刷新
              </button>
            </div>
            <div v-if="stageOptions.length" class="flex flex-wrap gap-2">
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
            <div v-if="stage" class="flex flex-wrap items-center gap-2 text-sm">
              <span class="break-all">当前关卡：{{ stageTitle(stage) }}</span>
              <button
                type="button"
                class="btn btn-ghost btn-sm min-h-11"
                @click="clearStage"
              >
                清除关卡
              </button>
            </div>
            <div
              v-show="filters"
              class="space-y-2 rounded-lg bg-base-content/5 p-3"
            >
              <label class="block text-sm"
                >{{ tab === "mine" ? "托管账号" : "练度参考账号" }}
                <select
                  v-model="account"
                  class="select mt-1 min-h-11 w-full"
                  :disabled="accountsLoading || busy"
                >
                  <option value="">
                    {{ tab === "mine" ? "全部账号" : "选择托管账号" }}
                  </option>
                  <option
                    v-for="{ status } in gamesStore.gameList"
                    :key="status.account"
                    :value="status.account"
                  >
                    {{ status.nick_name || "未命名博士" }} ·
                    {{ status.account }}
                  </option>
                </select>
              </label>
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
              <p
                v-if="boxLoading"
                role="status"
                class="text-sm text-base-content/75"
              >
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
              <label
                v-if="tab === 'published'"
                class="flex min-h-11 cursor-pointer items-center gap-2 text-sm"
              >
                <input
                  class="checkbox checkbox-sm"
                  type="checkbox"
                  :checked="category === 'recommended'"
                  :disabled="busy || !account || !stage"
                  @change="
                    discovery =
                      discovery === 'latest' ? 'recommended' : 'latest'
                  "
                />优先推荐匹配练度的作业
              </label>
              <p
                v-if="tab === 'published' && (!account || !stage)"
                class="text-xs text-base-content/75"
              >
                选择账号和关卡后可按练度推荐。
              </p>
              <label
                v-if="category !== 'recommended'"
                class="flex min-h-11 items-center gap-2 text-sm"
                ><input
                  v-model="hideShortages"
                  type="checkbox"
                  class="checkbox checkbox-sm"
                  :disabled="!chars"
                />隐藏练度不足的录像</label
              >
              <div class="flex justify-end gap-2">
                <button
                  class="btn btn-ghost min-h-11"
                  :disabled="busy"
                  @click="switchList(tab)"
                >
                  重置</button
                ><button class="btn btn-info min-h-11" @click="filters = false">
                  收起筛选
                </button>
              </div>
            </div>
            <p v-if="!filters && account" class="break-all text-sm">
              {{ account }} ·
              {{
                category === "recommended"
                  ? "练度推荐"
                  : tab === "mine"
                    ? "指定账号"
                    : "练度参考"
              }}{{ hideShortages ? " · 隐藏练度不足" : ""
              }}<span v-if="boxError" class="text-warning">
                · 练度读取失败，请展开筛选重试</span
              >
            </p>
          </section>
          <BattleRecordRecommendations
            v-if="category === 'recommended'"
            :account="account"
            :stage="stage"
            :chars="chars"
            v-model:hide-shortages="hideShortages"
            :stage-title="stageTitle"
            :char-title="charTitle"
            :can-adopt="canAdopt"
            :busy="busy"
            @adopt="adoptionTarget = $event"
            :show-collection="showExtras"
            @collect="addToCollection"
          />
          <section v-else class="space-y-3" aria-label="录像列表">
            <div
              v-if="loading"
              role="status"
              class="flex min-h-40 items-center justify-center gap-3"
            >
              <span
                class="loading loading-spinner"
                aria-hidden="true"
              />正在加载录像…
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
                      : stage || (tab === "mine" && account)
                        ? "暂无符合筛选条件的录像。"
                        : tab === "mine"
                          ? "暂无录像，托管作战后可在此查看。"
                          : "暂无公开录像。"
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
                <template #actions>
                  <button
                    v-if="canAdopt"
                    type="button"
                    class="btn btn-info btn-sm min-h-11 whitespace-nowrap px-1 sm:px-2"
                    :disabled="busy"
                    @click="adoptionTarget = item.record"
                  >
                    采用此录像
                  </button>
                  <button
                    v-if="showExtras && item.record.published_at !== null"
                    type="button"
                    class="btn btn-outline btn-info btn-sm min-h-11 whitespace-nowrap px-1 sm:px-2"
                    :class="{ 'col-span-3': tab === 'mine' }"
                    :disabled="busy"
                    @click="addToCollection(item.record)"
                  >
                    加入合集
                  </button>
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
        </template>
      </div>
    </div>
    <AdaptiveDialog v-model:open="guideOpen" title="如何获取录像？">
      <div class="space-y-3 p-4 text-sm md:p-6">
        <p>这里保存的是代理指挥记录，不是视频文件。</p>
        <ol class="list-decimal space-y-2 pl-5">
          <li>在游戏中通关并保存该关卡的代理指挥。</li>
          <li>在托管设置中安排同一账号代理作战该关卡，等待成功结算。</li>
          <li>
            回到「我的录像」刷新列表，找到自己的原始录像，点击「发布录像」。
          </li>
        </ol>
        <p>仅在游戏中通关不会立即同步。采用他人的录像不能作为原作发布。</p>
        <button class="btn btn-info min-h-11 w-full" @click="guideOpen = false">
          知道了
        </button>
      </div>
    </AdaptiveDialog>
    <AdaptiveDialog v-model:open="resultOpen" title="采用结果">
      <div class="space-y-4 p-4 md:p-6">
        <p class="break-all">{{ account }} · {{ notice }}</p>
        <div class="grid grid-cols-2 gap-2">
          <button class="btn btn-ghost min-h-11" @click="resultOpen = false">
            继续浏览</button
          ><button
            class="btn btn-info min-h-11"
            @click="
              resultOpen = false;
              section = 'tasks';
            "
          >
            查看作战队列
          </button>
        </div>
      </div>
    </AdaptiveDialog>
    <AdaptiveDialog v-model:open="adoptionOpen" title="确认采用录像">
      <div class="space-y-4 p-4 md:p-6">
        <p class="break-all text-sm">
          {{ adoptionTarget ? stageTitle(adoptionTarget.stage_id) : "" }}
        </p>
        <label class="block text-sm"
          >采用账号<select
            v-model="account"
            class="select mt-1 min-h-11 w-full"
            :disabled="accountsLoading || busy"
          >
            <option value="">请选择托管账号</option>
            <option
              v-for="{ status } in gamesStore.gameList"
              :key="status.account"
              :value="status.account"
            >
              {{ status.nick_name || "未命名博士" }} · {{ status.account }}
            </option>
          </select></label
        >
        <p v-if="accountsLoading || boxLoading" role="status">
          正在加载账号信息…
        </p>
        <p
          v-else-if="accountsError || boxError"
          role="alert"
          class="text-warning"
        >
          {{ accountsError || boxError
          }}<button
            class="btn btn-ghost min-h-11"
            @click="accountsError ? loadAccounts() : reloadBox()"
          >
            重试
          </button>
        </p>
        <p v-else-if="!gamesStore.gameList.length">暂无可用的托管账号。</p>
        <ul class="list-inside list-disc space-y-2 text-sm">
          <li>仅限已三星通关的关卡，不保证本次三星。</li>
          <li>
            可能替换第一编队和编队名、覆盖原代理，并按托管设置消耗理智及恢复道具。
          </li>
          <li>
            本页只确认是否入队，不提供执行结果或取消功能；请求结果未确认时请先核对作战队列和日志。
          </li>
        </ul>
        <p
          v-if="account && !boxLoading && adoptionComparison"
          class="text-sm text-warning"
        >
          {{
            adoptionComparison.shortages.length
              ? adoptionComparison.shortages.join("；")
              : "未发现已知练度不足，但资料仍不完整。"
          }}
          {{ adoptionComparison.unknowns.join("；") }}
        </p>
        <p
          v-if="actionError"
          role="alert"
          class="break-words text-sm text-error"
        >
          {{ actionError }}
        </p>
        <div
          class="flex flex-wrap justify-end gap-2 max-md:grid max-md:grid-cols-2"
        >
          <button
            type="button"
            class="btn btn-ghost min-h-11"
            :disabled="busy"
            @click="adoptionOpen = false"
          >
            暂不采用
          </button>
          <button
            type="button"
            class="btn btn-info min-h-11"
            :disabled="
              !account || busy || boxLoading || accountsLoading || !canAdopt
            "
            @click="confirmAdoption"
          >
            {{ busy ? "提交中…" : "确认采用" }}
          </button>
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
            class="textarea min-h-24 w-full md:min-h-32"
            :disabled="busy"
          />
        </label>
        <p class="text-xs text-base-content/75">可留空，不影响录像内容。</p>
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
            {{ busy ? "保存中…" : "保存" }}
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
import { computed, onMounted, ref, watch } from "vue";
import { useUserStore } from "@/stores/useUserStore";
import { canAccessSystemAdmin } from "@/utils/permission";
import { useGamesStore } from "@/stores/useGamesStore";
import apiClient from "@/services/apiClient";
import { assets } from "@/services/assets";
import { BattleRecordsApi } from "@/services/battleRecords";
import { useBattleRecords } from "@/composables/useBattleRecords";
import { compareBattleRecord } from "@/utils/battleRecordCompatibility";
import { setMsg } from "@/utils/toast";
import { Type } from "@/constants/ui";
import type { BattleRecord } from "@/shared/types/battleRecord";
import BattleRecordCard from "@/components/battle-records/BattleRecordCard.vue";
import BattleRecordContributors from "@/components/battle-records/BattleRecordContributors.vue";
import BattleRecordTasks from "@/components/battle-records/BattleRecordTasks.vue";
import BattleRecordRecommendations from "@/components/battle-records/BattleRecordRecommendations.vue";
import AdaptiveDialog from "@/shared/components/overlay/AdaptiveDialog.vue";
import BattleRecordCollection from "@/components/battle-records/BattleRecordCollection.vue";
import {
  COLLECTION_LIMIT,
  type BattleRecordCollection as Collection,
} from "@/utils/battleRecordCollection";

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
  adopt,
} = useBattleRecords(new BattleRecordsApi(apiClient), "published");
const user = useUserStore();
const canAdopt = computed(
  () => user.isLogin && canAccessSystemAdmin(user.info.permission),
);
const section = ref<
  "browse" | "tasks" | "collections" | "progression" | "contributors"
>("browse");
const showExtras = false;
const sections = computed(() => [
  { key: "browse" as const, label: "浏览录像" },
  { key: "tasks" as const, label: "作战队列" },
  ...(showExtras
    ? [
        { key: "collections" as const, label: "作业合集" },
        { key: "progression" as const, label: "自动推图" },
        { key: "contributors" as const, label: "名人堂" },
      ]
    : []),
]);
const collection = ref<Collection>({ name: "我的作业合集", entries: [] });
const upcoming = computed(() => {
  if (section.value === "progression")
    return {
      title: "自动推图",
      description:
        "按关卡顺序查找作业，推进尚未通关的关卡。首次通关与连续执行尚未开放。",
      actions: ["开始推图"],
    };
  return null;
});
const discovery = ref<"recommended" | "latest">("latest");
const filters = ref(false);
const guideOpen = ref(false);
const resultOpen = ref(false);
watch([account, stage], () => {
  if (!account.value || !stage.value) discovery.value = "latest";
  if (!account.value) hideShortages.value = false;
});
function switchList(next: "published" | "mine") {
  // 查询条件变化时由 useBattleRecords 自动加载，否则主动刷新当前首页。
  const refresh =
    tab.value === next &&
    !stage.value &&
    page.value === 1 &&
    !(next === "mine" && account.value);
  filters.value = false;
  page.value = 1;
  clearStage();
  hideShortages.value = false;
  discovery.value = "latest";
  account.value = "";
  tab.value = next;
  if (refresh) void reload();
}
const categories = [
  { key: "published" as const, label: "最新分享" },
  { key: "mine" as const, label: "我的录像" },
];
const category = computed({
  get: () => (tab.value === "mine" ? "mine" : discovery.value),
  set: (value: "mine" | "recommended" | "latest") => {
    if (value !== "mine") discovery.value = value;
    tab.value = value === "mine" ? "mine" : "published";
  },
});
const hideShortages = ref(false);
const stageKeyword = ref("");
const stageError = ref("");
const accountsError = ref("");
const accountsLoading = ref(false);
const adoptionTarget = ref<BattleRecord | null>(null);
const publication = ref<{ record: BattleRecord; published: boolean } | null>(
  null,
);
const adoptionOpen = computed({
  get: () => !!adoptionTarget.value,
  set: (open) => {
    if (!open && !busy.value) adoptionTarget.value = null;
  },
});
const publicationOpen = computed({
  get: () => !!publication.value,
  set: (open) => {
    if (!open && !busy.value) publication.value = null;
  },
});
const editorOpen = computed({
  get: () => !!editing.value,
  set: (open) => {
    if (!open && !busy.value) editing.value = null;
  },
});
const charTitle = (id: string) =>
  assets.value.getCharName(id) === "未知干员"
    ? id
    : assets.value.getCharName(id);
const stageTitle = (id: string) => {
  const info = assets.value.stages.value[id];
  return [info?.code, info?.name].filter(Boolean).join(" ") || id;
};
const stageOptions = computed(() =>
  Object.entries(assets.value.filteredStages(stageKeyword.value)).map(
    ([id, value]) => ({ id, label: `${value.code} ${value.name}` }),
  ),
);
const adoptionComparison = computed(() =>
  adoptionTarget.value
    ? compareBattleRecord(adoptionTarget.value.squad, chars.value, charTitle)
    : null,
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
watch([section, canAdopt, category, stage, page], () => {
  adoptionTarget.value = null;
});
watch([section, account, canAdopt, category, stage, page], () => {
  publication.value = null;
  editing.value = null;
  actionError.value = "";
});
watch(notice, (message) => {
  if (message && !adoptionTarget.value) setMsg(message, Type.Success);
});
watch(actionError, (message) => {
  if (message && !editing.value && !adoptionTarget.value)
    setMsg(message, Type.Error);
});
function addToCollection(record: BattleRecord) {
  if (record.published_at === null) {
    setMsg("请先发布录像，再加入分享清单", Type.Info);
    return;
  }
  if (
    collection.value.entries.some(
      (entry) => entry.replay_hash === record.replay_hash,
    )
  ) {
    setMsg("此录像已在作业合集中", Type.Info);
    return;
  }
  if (collection.value.entries.length >= COLLECTION_LIMIT) {
    setMsg(`最多可加入 ${COLLECTION_LIMIT} 份录像`, Type.Error);
    return;
  }
  collection.value.entries = [
    ...collection.value.entries,
    { stage_id: record.stage_id, replay_hash: record.replay_hash },
  ];
  setMsg("已加入作业合集，请在合集页复制保存", Type.Success);
}
function selectStage(id: string) {
  stage.value = id;
  stageKeyword.value = "";
  stageError.value = "";
}
function recommendStage(id: string) {
  selectStage(id);
  category.value = "recommended";
  section.value = "browse";
}
function browseStage(id: string) {
  selectStage(id);
  category.value = "latest";
  section.value = "browse";
}
function clearStage() {
  stage.value = "";
  stageKeyword.value = "";
  stageError.value = "";
}
function applyStage() {
  if (!stageKeyword.value.trim()) clearStage();
  else if (stageOptions.value.length === 1)
    selectStage(stageOptions.value[0].id);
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
async function confirmAdoption() {
  const target = adoptionTarget.value;
  if (
    !target ||
    !canAdopt.value ||
    busy.value ||
    !gamesStore.gameList.some((game) => game.status.account === account.value)
  )
    return;
  await adopt(target);
  if (notice.value) {
    adoptionTarget.value = null;
    resultOpen.value = true;
  }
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
  if (!gamesStore.gameList.length) void loadAccounts();
});
</script>

<style scoped>
/* Keep touch targets above the legacy global 40px small-button height. */
.btn-sm {
  min-height: 2.75rem;
}
nav button:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: -2px;
}
.record-center {
  --color-info: #fbb34e;
  --color-info-content: #261b0d;
}
.browse-panel {
  padding: clamp(12px, 2vw, 28px);
}
.browse-panel :deep(article.s-card) {
  padding: 16px 0;
  border-top: 1px solid #ffffff18;
  border-radius: 0;
  box-shadow: none;
  background: transparent;
}
.record-filters :is(input.input, select) {
  background: #242220;
  border-radius: 8px;
}
.record-tabs button:focus-visible {
  outline: 2px solid var(--color-info);
  outline-offset: -2px;
}
</style>
