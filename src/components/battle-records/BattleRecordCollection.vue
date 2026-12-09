<template>
  <section class="space-y-4" aria-label="作业合集分享清单">
    <div class="s-card space-y-3">
      <h2 class="text-lg font-semibold">作业合集 · 分享清单</h2>
      <p class="text-sm text-base-content/75">
        从录像卡片加入作业，按顺序整理后复制给他人；也可以粘贴收到的合集。这里只整理公开录像引用，不上传服务器。刷新或离开本页会清空，请先复制保存。
      </p>
      <label class="form-control w-full">
        <span class="label-text mb-2">合集名称</span>
        <input
          :value="collection.name"
          class="input w-full"
          maxlength="60"
          @input="rename(($event.target as HTMLInputElement).value)"
        />
      </label>
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          class="btn btn-outline btn-info min-h-11"
          :disabled="!collection.entries.length || busy"
          @click="openTransfer('export')"
        >
          复制分享文本
        </button>
        <button
          type="button"
          class="btn btn-outline btn-info min-h-11"
          :disabled="busy"
          @click="openTransfer('import')"
        >
          粘贴导入
        </button>
        <button
          type="button"
          class="btn btn-outline btn-info min-h-11"
          :disabled="!collection.entries.length || loading || busy"
          @click="verify"
        >
          {{ error ? "重试核验" : "核验公开录像" }}
        </button>
        <button
          v-if="loading"
          type="button"
          class="btn btn-ghost min-h-11"
          @click="cancel"
        >
          停止核验
        </button>
      </div>
      <p class="text-xs text-base-content/75">
        最多 {{ COLLECTION_LIMIT }} 份。分享文本不含账号、Box
        或录像原文；核验只读取本轮公开列表，录像撤回或分页变动可能使引用不可用。不是服务器共享合集，也不连续执行关卡。
      </p>
      <p v-if="loading" role="status" class="text-sm">
        正在从公开列表核验，请稍候…
      </p>
      <p v-if="error" role="alert" class="break-words text-sm text-warning">
        {{ error }}
      </p>
      <p v-if="verified" role="status" class="text-sm">
        本轮核验：{{ verified.filter(Boolean).length }} /
        {{ collection.entries.length }} 份可查看；这不表示已执行或保证三星。
      </p>
      <label v-if="canAdopt" class="form-control w-full">
        <span class="label-text mb-2">目标账号（逐份确认采用）</span>
        <select
          :value="account"
          class="select w-full"
          :disabled="busy"
          @change="
            $emit('update:account', ($event.target as HTMLSelectElement).value)
          "
        >
          <option value="">请选择账号</option>
          <option
            v-for="game in accounts"
            :key="game.account"
            :value="game.account"
          >
            {{ game.label }}
          </option>
        </select>
      </label>
      <p v-if="boxError" role="alert" class="text-sm text-warning">
        {{ boxError }}
      </p>
      <p v-if="boxLoading" role="status" class="text-sm">正在加载账号练度…</p>
    </div>
    <p
      v-if="!collection.entries.length"
      class="px-5 text-sm text-base-content/75"
    >
      清单还是空的。请在浏览录像或名人堂中点击“加入合集”，或粘贴导入分享文本。
    </p>
    <article
      v-for="(item, index) in items"
      :key="item.entry.replay_hash"
      class="space-y-2"
    >
      <div class="s-card space-y-2">
        <h3 class="break-words font-medium">
          {{ index + 1 }}. {{ stageTitle(item.entry.stage_id) }}
        </h3>
        <p class="break-all text-xs text-base-content/75">
          录像：{{ item.entry.replay_hash }}
        </p>
        <p v-if="!item.record" class="text-sm text-base-content/75">
          {{
            verified
              ? "本轮未找到公开录像，可能已撤回；不能采用。"
              : "尚未核验，不能采用。"
          }}
        </p>
        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            class="btn btn-ghost btn-sm min-h-11"
            :disabled="index === 0 || busy || loading"
            :aria-label="`上移第${index + 1}份作业`"
            @click="move(index, -1)"
          >
            上移
          </button>
          <button
            type="button"
            class="btn btn-ghost btn-sm min-h-11"
            :disabled="index === items.length - 1 || busy || loading"
            :aria-label="`下移第${index + 1}份作业`"
            @click="move(index, 1)"
          >
            下移
          </button>
          <button
            type="button"
            class="btn btn-ghost btn-sm min-h-11"
            :disabled="busy || loading"
            :aria-label="`移除第${index + 1}份作业`"
            @click="remove(index)"
          >
            移除
          </button>
          <button
            type="button"
            class="btn btn-outline btn-info btn-sm min-h-11"
            :disabled="busy"
            @click="$emit('recommend', item.entry.stage_id)"
          >
            查找同关录像
          </button>
        </div>
      </div>
      <BattleRecordCard
        v-if="item.record"
        :record="item.record"
        :stage-name="stageTitle(item.entry.stage_id)"
        :char-name="charTitle"
        :comparison="compareBattleRecord(item.record.squad, chars, charTitle)"
        :has-box="!!chars"
        :chars="chars"
        :busy="busy"
      >
        <template v-if="canAdopt" #actions>
          <button
            type="button"
            class="btn btn-outline btn-info btn-sm min-h-11 whitespace-nowrap px-1 sm:px-2"
            :disabled="!account || busy || boxLoading || !!boxError"
            @click="$emit('adopt', item.record)"
          >
            采用此录像
          </button>
        </template>
      </BattleRecordCard>
    </article>
    <AdaptiveDialog
      :open="!!transfer"
      :title="transfer === 'export' ? '分享作业合集' : '导入作业合集'"
      @update:open="
        (open) => {
          if (!open) transfer = null;
        }
      "
    >
      <div class="space-y-4 p-4 md:p-6">
        <p class="text-sm">
          {{
            transfer === "export"
              ? "复制下面的完整文本发给他人，或自行保存。内容只是一份录像引用清单。"
              : "粘贴完整分享文本。导入会替换当前清单；如需保留，请先复制当前清单。导入后仍需核验公开录像。"
          }}
        </p>
        <label class="form-control w-full">
          <span class="label-text mb-2">合集分享文本</span>
          <textarea
            ref="textArea"
            v-model="shareText"
            class="textarea min-h-48 w-full"
            :readonly="transfer === 'export'"
            maxlength="20000"
            spellcheck="false"
          />
        </label>
        <p
          v-if="transferError"
          role="alert"
          class="break-words text-sm text-warning"
        >
          {{ transferError }}
        </p>
        <div class="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            class="btn btn-ghost min-h-11"
            @click="transfer = null"
          >
            关闭
          </button>
          <button
            v-if="transfer === 'export'"
            type="button"
            class="btn btn-info min-h-11"
            @click="copy"
          >
            复制全文
          </button>
          <button
            v-else
            type="button"
            class="btn btn-info min-h-11"
            @click="importText"
          >
            导入并替换清单
          </button>
        </div>
      </div>
    </AdaptiveDialog>
  </section>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, watch } from "vue";
import type { ApiGameChar } from "@/shared/types/api";
import type { BattleRecord } from "@/shared/types/battleRecord";
import { BattleRecordsApi } from "@/services/battleRecords";
import apiClient from "@/services/apiClient";
import {
  COLLECTION_LIMIT,
  decodeCollection,
  encodeCollection,
  resolveCollection,
  type BattleRecordCollection,
} from "@/utils/battleRecordCollection";
import { compareBattleRecord } from "@/utils/battleRecordCompatibility";
import BattleRecordCard from "./BattleRecordCard.vue";
import AdaptiveDialog from "@/shared/components/overlay/AdaptiveDialog.vue";

const props = defineProps<{
  collection: BattleRecordCollection;
  account: string;
  accounts: { account: string; label: string }[];
  chars: ApiGameChar[] | null;
  canAdopt: boolean;
  busy: boolean;
  boxLoading: boolean;
  boxError: string;
  stageTitle: (id: string) => string;
  charTitle: (id: string) => string;
}>();
const emit = defineEmits<{
  "update:collection": [value: BattleRecordCollection];
  "update:account": [value: string];
  adopt: [record: BattleRecord];
  recommend: [stage: string];
}>();
const api = new BattleRecordsApi(apiClient);
const loading = ref(false),
  error = ref("");
const verified = ref<(BattleRecord | null)[] | null>(null);
const items = computed(() =>
  props.collection.entries.map((entry, index) => ({
    entry,
    record: verified.value?.[index],
  })),
);
const transfer = ref<"import" | "export" | null>(null),
  shareText = ref(""),
  transferError = ref("");
const textArea = ref<HTMLTextAreaElement>();
let generation = 0,
  disposed = false;
function cancel() {
  generation++;
  loading.value = false;
  error.value = "";
  verified.value = null;
}
watch(() => props.collection.entries, cancel, { deep: true, flush: "sync" });
onScopeDispose(() => {
  disposed = true;
  cancel();
});
function rename(name: string) {
  emit("update:collection", { ...props.collection, name });
}
function move(index: number, offset: number) {
  const entries = [...props.collection.entries],
    target = index + offset;
  if (target < 0 || target >= entries.length) return;
  [entries[index], entries[target]] = [entries[target], entries[index]];
  emit("update:collection", { ...props.collection, entries });
}
function remove(index: number) {
  emit("update:collection", {
    ...props.collection,
    entries: props.collection.entries.filter((_, i) => i !== index),
  });
}
async function verify() {
  if (loading.value || !props.collection.entries.length) return;
  cancel();
  loading.value = true;
  const id = generation;
  try {
    const result = await resolveCollection(
      api,
      props.collection.entries,
      () => !disposed && generation === id,
    );
    if (result && !disposed && generation === id) verified.value = result;
  } catch (cause) {
    if (!disposed && generation === id)
      error.value =
        cause instanceof Error ? cause.message : "公开录像核验失败，请重试";
  } finally {
    if (!disposed && generation === id) loading.value = false;
  }
}
function openTransfer(mode: "import" | "export") {
  error.value = "";
  transferError.value = "";
  try {
    shareText.value =
      mode === "export"
        ? encodeCollection(props.collection.name, props.collection.entries)
        : "";
    transfer.value = mode;
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : "无法生成分享文本";
  }
}
function importText() {
  try {
    const value = decodeCollection(shareText.value);
    emit("update:collection", value);
    transfer.value = null;
  } catch (cause) {
    transferError.value =
      cause instanceof Error ? cause.message : "分享文本无效";
  }
}
async function copy() {
  const text = shareText.value;
  try {
    await navigator.clipboard.writeText(text);
    if (!disposed && transfer.value === "export" && text === shareText.value)
      transferError.value = "已复制，可以发送或自行保存。";
  } catch {
    if (!disposed && transfer.value === "export" && text === shareText.value) {
      textArea.value?.focus();
      textArea.value?.select();
      transferError.value = "浏览器未允许自动复制，已选中文本，请手动复制。";
    }
  }
}
</script>

<style scoped>
.btn-sm {
  min-height: 2.75rem;
}
</style>
