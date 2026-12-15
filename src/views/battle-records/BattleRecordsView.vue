<template>
  <div class="record-center pb-6">
    <SideMenuLayout :items="menu" :active-key="section" @select="selectSection">
      <div class="space-y-2 lg:space-y-3">
        <BattleRecordContributors
          v-if="section === 'contributors'"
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
          @adopt="requestAdoption"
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
          <AnnouncementCard
            title="📢 作业站试运营"
            :lines="[
              '作业站开始测试试运营，欢迎分享和使用录像。',
              '试运营期间功能与数据可能调整，遇到问题请及时反馈。',
            ]"
          />
          <section aria-label="筛选条件" class="record-browse space-y-2">
            <div class="flex items-center gap-1">
              <div
                role="group"
                aria-label="录像分类"
                class="grid flex-1 grid-cols-2 rounded-xl bg-base-content/5 p-1 sm:max-w-sm"
              >
                <span
                  aria-hidden="true"
                  class="col-start-1 row-start-1 rounded-lg bg-info motion-safe:transition-transform motion-safe:duration-300"
                  :class="{ 'translate-x-full': tab === 'mine' }"
                />
                <button
                  v-for="(item, index) in categories"
                  :key="item.key"
                  type="button"
                  class="relative row-start-1 min-h-11 cursor-pointer rounded-lg text-sm font-bold disabled:opacity-50"
                  :style="{ gridColumn: index + 1 }"
                  :class="
                    tab === item.key
                      ? 'text-info-content'
                      : 'text-base-content/70'
                  "
                  :aria-pressed="tab === item.key"
                  :disabled="busy"
                  @click="switchList(item.key)"
                >
                  {{ item.label }}
                </button>
              </div>
              <button
                class="btn btn-circle btn-ghost size-11"
                aria-label="如何获取录像"
                title="如何获取录像"
                :disabled="busy"
                @click="guideOpen = true"
              >
                <Icon
                  icon="mdi-help-circle-outline"
                  class="size-6"
                  aria-hidden="true"
                />
              </button>
            </div>
            <div class="flex items-center gap-1">
              <form class="min-w-0 flex-1" @submit.prevent="applyStage">
                <label class="input min-h-11 w-full min-w-0 gap-1 px-2">
                  <Icon
                    icon="mdi-magnify"
                    class="size-5 shrink-0 text-base-content/65"
                    aria-hidden="true"
                  />
                  <input
                    v-model="stageKeyword"
                    type="search"
                    class="min-w-0"
                    aria-label="关卡名称或代号"
                    placeholder="关卡名称或代号"
                    :disabled="busy"
                    @input="stageError = ''"
                  />
                </label>
              </form>
              <button
                class="btn btn-circle btn-ghost relative size-11"
                :aria-label="filterActive ? '筛选，已启用' : '筛选'"
                aria-haspopup="dialog"
                :aria-expanded="filters"
                :disabled="busy"
                @click="filters = true"
              >
                <Icon
                  icon="mdi-tune-variant"
                  class="size-6"
                  aria-hidden="true"
                />
                <span
                  v-if="filterActive"
                  class="absolute top-1 right-1 size-2 rounded-full bg-info"
                />
              </button>
              <button
                class="btn btn-circle btn-ghost size-11"
                aria-label="刷新录像"
                :disabled="
                  busy ||
                  (recommendations
                    ? !recommendations.ready || recommendations.loading
                    : loading)
                "
                @click="recommendations ? recommendations.scan() : reload()"
              >
                <Icon icon="mdi-refresh" class="size-6" aria-hidden="true" />
              </button>
            </div>
            <div
              v-if="stageOptions.length"
              class="flex max-h-52 flex-wrap gap-2 overflow-y-auto p-1"
            >
              <button
                v-for="option in stageOptions"
                :key="option.id"
                type="button"
                class="btn btn-outline btn-info h-auto min-h-11 max-w-full whitespace-normal break-all text-left"
                :disabled="busy"
                @click="selectStage(option.id)"
              >
                {{ option.label }}
              </button>
            </div>
            <p
              v-if="stageError"
              role="alert"
              class="flex items-center gap-2 text-sm text-warning"
            >
              <Icon icon="mdi-alert-circle-outline" aria-hidden="true" />{{
                stageError
              }}
            </p>
            <div v-if="filterActive" class="flex flex-wrap gap-1">
              <button
                v-if="stage"
                class="btn btn-ghost h-auto min-h-11 max-w-full whitespace-normal break-all px-2"
                :disabled="busy"
                :aria-label="'清除关卡 ' + stageTitle(stage)"
                @click="selectStage('')"
              >
                {{ stageTitle(stage)
                }}<Icon icon="mdi-close" aria-hidden="true" />
              </button>
              <button
                v-if="account"
                class="btn btn-ghost min-h-11 max-w-full px-2"
                :class="{ 'text-warning': boxError }"
                :disabled="busy"
                @click="filters = true"
              >
                <Icon
                  :icon="
                    boxError
                      ? 'mdi-alert-circle-outline'
                      : 'mdi-account-outline'
                  "
                  aria-hidden="true"
                />
                <span class="truncate"
                  >{{ account
                  }}{{
                    boxError
                      ? " · 练度读取失败"
                      : category === "recommended"
                        ? " · 练度推荐"
                        : ""
                  }}{{ hideShortages ? " · 隐藏练度不足" : "" }}</span
                >
              </button>
            </div>
          </section>
          <BattleRecordRecommendations
            v-if="category === 'recommended'"
            class="record-browse"
            ref="recommendations"
            :account="account"
            :stage="stage"
            :hide-shortages="hideShortages"
            :chars="chars"
            :busy="busy"
            :can-adopt="canAdopt"
            :show-collection="showExtras"
            @adopt="requestAdoption"
            @collect="addToCollection"
          />
          <section v-else class="record-browse space-y-3" aria-label="录像列表">
            <BattleRecordList
              :items="visibleRows"
              :loading="loading"
              :error="error"
              :empty="empty"
              :chars="chars"
              :can-adopt="canAdopt"
              :show-collection="showExtras"
              :busy="busy"
              @edit="edit"
              @publication="requestPublication"
              @retry="reload"
              @adopt="requestAdoption"
              @collect="addToCollection"
            />
            <nav
              v-if="!loading && !error"
              class="flex flex-wrap items-center justify-between gap-1"
              aria-label="录像分页"
            >
              <button
                class="btn btn-outline btn-info min-h-11 px-2"
                :disabled="page <= 1 || busy"
                @click="page--"
              >
                上一页
              </button>
              <span class="text-xs text-base-content/75"
                >第 {{ page }} 页 · {{ rows.length }} 条</span
              >
              <button
                class="btn btn-outline btn-info min-h-11 px-2"
                :disabled="!hasNext || busy"
                @click="page++"
              >
                下一页
              </button>
            </nav>
          </section>
        </template>
      </div>
    </SideMenuLayout>
    <AdaptiveDialog v-model:open="filters" title="筛选录像">
      <div class="space-y-3 overflow-y-auto p-4 md:p-6">
        <BattleRecordAccountPicker
          v-model="account"
          :tab="tab"
          :disabled="accountsLoading || busy"
          :loading="accountsLoading || boxLoading"
          :error="accountsError || boxError"
          @retry="accountsError ? loadAccounts() : reloadBox()"
        />
        <div class="flex flex-wrap gap-2">
          <label
            v-if="tab === 'published'"
            class="flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-base-content/5 px-3 text-sm has-disabled:opacity-60"
          >
            <input
              type="checkbox"
              class="toggle toggle-info toggle-sm"
              :checked="category === 'recommended'"
              :disabled="busy || !account || !stage"
              @change="
                discovery = discovery === 'latest' ? 'recommended' : 'latest'
              "
            />练度推荐
          </label>
          <label
            class="flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-base-content/5 px-3 text-sm has-disabled:opacity-60"
          >
            <input
              v-model="hideShortages"
              type="checkbox"
              class="toggle toggle-info toggle-sm"
              :disabled="busy || !chars"
            />隐藏练度不足
          </label>
        </div>
        <p
          v-if="tab === 'published' && (!account || !stage)"
          class="flex items-center gap-1 text-xs text-base-content/70"
        >
          <Icon
            icon="mdi-information-outline"
            aria-hidden="true"
          />推荐需先选账号和关卡
        </p>
        <div class="flex gap-2">
          <button
            class="btn btn-ghost min-h-11"
            :disabled="busy"
            @click="switchList(tab)"
          >
            重置</button
          ><button
            class="btn btn-info min-h-11 flex-1"
            @click="filters = false"
          >
            完成
          </button>
        </div>
      </div>
    </AdaptiveDialog>
    <AdaptiveDialog v-model:open="guideOpen" title="如何获取录像？">
      <ol
        class="grid grid-cols-3 gap-1 p-4 pb-8 text-center text-xs sm:text-sm"
      >
        <li
          v-for="(step, index) in guide"
          :key="step.label"
          class="relative flex flex-col items-center gap-2"
        >
          <Icon
            :icon="step.icon"
            class="size-12 rounded-full bg-info/15 p-3 text-info"
            aria-hidden="true"
          />
          {{ step.label }}
          <Icon
            v-if="index < guide.length - 1"
            icon="mdi-chevron-right"
            class="absolute top-3 -right-3 size-6 text-base-content/50"
            aria-hidden="true"
          />
        </li>
      </ol>
    </AdaptiveDialog>
    <AdaptiveDialog v-model:open="resultOpen" :title="notice">
      <div class="space-y-4 overflow-y-auto p-4 text-center md:p-6">
        <Icon
          v-if="resultOpen"
          icon="mdi-check-circle"
          class="result-check mx-auto size-16 text-emerald-400"
          aria-hidden="true"
        />
        <p role="status" class="break-all">{{ account }}</p>
        <div class="grid grid-cols-2 gap-2">
          <button class="btn btn-ghost min-h-11" @click="resultOpen = false">
            继续浏览
          </button>
          <button
            class="btn btn-info min-h-11"
            @click="
              resultOpen = false;
              section = 'tasks';
            "
          >
            查看队列
          </button>
        </div>
      </div>
    </AdaptiveDialog>
    <AdaptiveDialog
      v-if="adoptionTarget"
      v-model:open="adoptionOpen"
      title="使用这份录像"
    >
      <div class="space-y-4 overflow-y-auto p-4 md:p-6">
        <header class="flex items-center gap-4">
          <BattleRecordPerformance :stats="adoptionTarget.stats" ring-only />
          <h3 class="break-all text-xl font-bold">
            {{ stageTitle(adoptionTarget.stage_id) }}
          </h3>
        </header>
        <BattleRecordAccountPicker
          v-model="account"
          :disabled="accountsLoading || busy"
          :loading="accountsLoading || boxLoading"
          :error="accountsError || boxError"
          @retry="accountsError ? loadAccounts() : reloadBox()"
        />
        <BattleRecordSquad
          v-if="adoptionComparison"
          :comparison="adoptionComparison"
          :chars="chars"
        />
        <ul class="flex flex-wrap gap-1.5">
          <li
            v-for="item in consequences"
            :key="item.label"
            class="badge badge-sm gap-1 border-0 bg-info/15 text-info"
          >
            <Icon :icon="item.icon" aria-hidden="true" />{{ item.label }}
          </li>
        </ul>
        <p
          v-if="actionError"
          role="alert"
          class="flex items-center gap-2 break-all text-sm text-error"
        >
          <Icon
            icon="mdi-alert-circle-outline"
            class="shrink-0"
            aria-hidden="true"
          />{{ actionError }}
        </p>
        <button
          type="button"
          class="btn btn-info min-h-11 w-full"
          :disabled="
            !account || busy || boxLoading || accountsLoading || !canAdopt
          "
          @click="confirmAdoption"
        >
          {{ busy ? "提交中…" : "加入队列" }}
        </button>
      </div>
    </AdaptiveDialog>
    <AdaptiveDialog v-model:open="editorOpen" title="编辑录像信息">
      <form class="space-y-4 overflow-y-auto p-4 md:p-6" @submit.prevent="save">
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
        <p
          v-if="actionError"
          role="alert"
          class="flex items-center gap-2 break-all text-sm text-error"
        >
          <Icon icon="mdi-alert-circle-outline" aria-hidden="true" />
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
      :title="publication?.published ? '公开录像？' : '取消公开？'"
    >
      <div class="space-y-4 overflow-y-auto p-4 md:p-6">
        <p v-if="publication" class="break-all font-semibold">
          {{ stageTitle(publication.record.stage_id) }}
          {{ publication.record.metadata.name }}
        </p>
        <p v-if="publication" class="text-sm text-base-content/75">
          {{
            publication.published
              ? "他人可见：昵称、头像、编队、名称和描述"
              : "已有使用不受影响"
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
import { computed, onMounted, ref, useTemplateRef, watch } from "vue";
import { Icon } from "@iconify/vue";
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
import BattleRecordList from "@/components/battle-records/BattleRecordList.vue";
import BattleRecordPerformance from "@/components/battle-records/BattleRecordPerformance.vue";
import BattleRecordSquad from "@/components/battle-records/BattleRecordSquad.vue";
import BattleRecordAccountPicker from "@/components/battle-records/BattleRecordAccountPicker.vue";
import BattleRecordContributors from "@/components/battle-records/BattleRecordContributors.vue";
import BattleRecordTasks from "@/components/battle-records/BattleRecordTasks.vue";
import BattleRecordRecommendations from "@/components/battle-records/BattleRecordRecommendations.vue";
import AnnouncementCard from "@/shared/components/ui/AnnouncementCard.vue";
import SideMenuLayout from "@/shared/components/ui/SideMenuLayout.vue";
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
const showExtras = false;
const sections = [
  { key: "browse" as const, name: "浏览录像", icon: "mdi-play-box-outline" },
  { key: "tasks" as const, name: "作战队列", icon: "mdi-format-list-bulleted" },
  ...(showExtras
    ? [
        {
          key: "collections" as const,
          name: "作业合集",
          icon: "mdi-folder-outline",
        },
        {
          key: "progression" as const,
          name: "自动推图",
          icon: "mdi-map-outline",
        },
        {
          key: "contributors" as const,
          name: "名人堂",
          icon: "mdi-trophy-outline",
        },
      ]
    : []),
];
type Section = (typeof sections)[number]["key"];
const section = ref<Section>("browse");
const menu = computed(() =>
  sections.map((item) => ({ ...item, disabled: busy.value })),
);
function selectSection(key: Section) {
  section.value = key;
  if (key === "browse") switchList("published");
}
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
const recommendations =
  useTemplateRef<InstanceType<typeof BattleRecordRecommendations>>(
    "recommendations",
  );
const filterActive = computed(() => !!(stage.value || account.value));
const guide = [
  { icon: "mdi-content-save-outline", label: "保存代理指挥" },
  { icon: "mdi-robot-outline", label: "托管通关一次" },
  { icon: "mdi-refresh", label: "刷新我的录像" },
];
const consequences = [
  { icon: "mdi-star-three-points-outline", label: "需已三星" },
  { icon: "mdi-account-switch-outline", label: "替换第一编队" },
  { icon: "mdi-flask-outline", label: "消耗理智" },
];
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
  selectStage("");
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
    if (!open) adoptionTarget.value = null;
  },
});
const publicationOpen = computed({
  get: () => !!publication.value,
  set: (open) => {
    if (!open) publication.value = null;
  },
});
const editorOpen = computed({
  get: () => !!editing.value,
  set: (open) => {
    if (!open) editing.value = null;
  },
});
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
    ? compareBattleRecord(adoptionTarget.value.squad, chars.value)
    : null,
);
const visibleRows = computed(() =>
  rows.value
    .map((record) => ({
      record,
      comparison: compareBattleRecord(record.squad, chars.value),
    }))
    .filter(
      (item) =>
        !hideShortages.value || item.comparison.status !== "insufficient",
    ),
);
const empty = computed(() => {
  if (rows.value.length) return "本页录像已隐藏";
  if (page.value > 1) return "没有更多录像";
  if (stage.value || (tab.value === "mine" && account.value))
    return "没有符合条件的录像";
  return tab.value === "mine" ? "还没有录像" : "暂无公开录像";
});
watch([section, canAdopt, category, stage, page], () => {
  adoptionTarget.value = null;
});
watch([section, account, canAdopt, category, stage, page], () => {
  publication.value = null;
  editing.value = null;
  actionError.value = "";
});
watch(notice, (message) => {
  if (!message) return;
  if (!adoptionTarget.value) return setMsg(message, Type.Success);
  adoptionTarget.value = null;
  resultOpen.value = true;
});
watch([actionError, editing, adoptionTarget], ([message, editor, target]) => {
  if (message && !editor && !target) setMsg(message, Type.Error);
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
function applyStage() {
  if (!stageKeyword.value.trim()) selectStage("");
  else if (stageOptions.value.length === 1)
    selectStage(stageOptions.value[0].id);
  else
    stageError.value = stageOptions.value.length ? "请选择关卡" : "未找到关卡";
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
function requestAdoption(record: BattleRecord) {
  actionError.value = "";
  adoptionTarget.value = record;
}
function confirmAdoption() {
  const target = adoptionTarget.value;
  if (
    !target ||
    !canAdopt.value ||
    busy.value ||
    !gamesStore.gameList.some((game) => game.status.account === account.value)
  )
    return;
  return adopt(target);
}
async function loadAccounts() {
  accountsLoading.value = true;
  accountsError.value = "";
  try {
    if (!(await gamesStore.queryGameList()))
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
.record-center {
  --color-info: #fbb34e;
  --color-info-content: #261b0d;
}
.record-center :deep(dialog header .btn-circle) {
  width: 44px;
  height: 44px;
}
.record-center :deep(:is(dialog, .record-browse) button:focus-visible) {
  outline: 2px solid currentColor;
  outline-offset: -2px;
}
@media (prefers-reduced-motion: no-preference) {
  .record-center
    :deep(:is(dialog, .record-browse) button:active:not(:disabled)) {
    scale: 0.97;
  }
  .result-check {
    animation: confirm 0.45s ease-out;
  }
  @keyframes confirm {
    from {
      opacity: 0;
      transform: scale(0.5);
    }
    70% {
      transform: scale(1.12);
    }
  }
}
@media (prefers-reduced-motion: reduce) {
  .record-center :deep(dialog),
  .record-center :deep(:is(dialog, .record-browse) *),
  .record-center :deep(:is(dialog, .record-browse) *::before),
  .record-center :deep(:is(dialog, .record-browse) *::after) {
    animation: none !important;
    transition: none !important;
  }
  .record-center :deep(:is(dialog, .record-browse) .btn:active) {
    scale: none;
    transform: none;
  }
}
</style>
