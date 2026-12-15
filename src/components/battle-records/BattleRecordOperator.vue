<template>
  <button
    type="button"
    class="relative block size-11 cursor-pointer rounded-lg bg-base-content/10 hover:ring-2 hover:ring-info focus-visible:outline-info"
    :aria-label="label"
    :title="label"
    @click="open = true"
  >
    <img
      v-if="!failed"
      :src="avatar"
      loading="lazy"
      alt=""
      class="size-full rounded-lg object-cover"
      :class="{ 'grayscale opacity-60': check.status === 'missing' }"
      @error="failed = true"
    />
    <span v-else class="block truncate text-xs">{{ name }}</span>
    <span
      v-if="check.status !== 'unknown'"
      role="img"
      :aria-label="summary"
      class="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full border-2 border-base-100 text-xs font-black text-black"
      :class="badges[check.status].color"
      >{{ badges[check.status].symbol }}</span
    >
  </button>
  <AdaptiveDialog v-if="open" v-model:open="open" :title="`${name} · 录像配置`">
    <div class="space-y-3 overflow-y-auto p-4">
      <p
        v-if="summary"
        class="text-sm"
        :class="check.status === 'ok' ? 'text-emerald-400' : 'text-info'"
      >
        {{ summary }}
      </p>
      <p>
        精英{{ member.evolve_phase }} · Lv.{{ member.level }} · 潜能{{
          potential
        }}
      </p>
      <p>
        {{
          skill
            ? `S${skill.slot} ${skill.name} · ${valid ? Math.min(7, member.skill_level) + "级" : "等级待确认"}${mastery ? " · 专精" + mastery + "阶" : ""}`
            : fallback
        }}
      </p>
      <p v-if="member.tmpl_id" class="break-all">形态：{{ member.tmpl_id }}</p>
      <p class="break-all">录像模组：{{ equipped?.code }} {{ equipment }}</p>
      <template v-if="choices.length">
        <label class="block"
          >试选模组<select
            v-model="preview"
            class="select mt-1 min-h-11 w-full min-w-0"
          >
            <option value="">不装备</option>
            <option
              v-if="member.uniequip_id && !equipped"
              :value="member.uniequip_id"
            >
              录像原配置
            </option>
            <option v-for="[id, item] in choices" :key="id" :value="id">
              {{ item.code }} · {{ item.name }}
            </option>
          </select></label
        >
      </template>
      <button
        type="button"
        class="btn btn-info min-h-11 max-md:w-full"
        @click="open = false"
      >
        关闭
      </button>
    </div>
  </AdaptiveDialog>
</template>
<script setup lang="ts">
import { computed, ref, watch } from "vue";
import AdaptiveDialog from "@/shared/components/overlay/AdaptiveDialog.vue";
import type { MemberCheck } from "@/utils/battleRecordCompatibility";
import { assets } from "@/services/assets";
import type { ApiGameChar } from "@/shared/types/api";
import { getCharAvatarUrl } from "@/utils/resource";
import {
  describeRecordSkill,
  describeRecordEquipment,
} from "@/utils/battleRecordPresentation";
import catalog from "@/utils/battleRecordCatalog.json";
// closure-studio/ArknightsGamedataPure c087cb6f：按形态与技能、模组 ID 查找，不以名称推断。
type Entry = {
  skills: Record<string, { slot: number; name: string }>;
  modules: Record<string, { name: string; code: string }>;
};
const entries: Record<string, Entry> = catalog;
const props = defineProps<{
  check: MemberCheck;
  chars: ApiGameChar[] | null;
}>();
const member = computed(() => props.check.member);
const name = computed(() => {
  const id = member.value.char_id;
  const title = assets.value.getCharName(id);
  return title === "未知干员" ? id : title;
});
const badges = {
  ok: { symbol: "✓", color: "bg-emerald-400" },
  short: { symbol: "!", color: "bg-info" },
  missing: { symbol: "✕", color: "bg-red-400" },
};
const summary = computed(() => {
  const check = props.check;
  switch (check.status) {
    case "ok":
      return "练度达标";
    case "short":
      return check.dimensions.join("、") + "不足";
    case "missing":
      return "未拥有";
    case "unknown":
      return props.chars ? "练度待确认" : "";
  }
});
const label = computed(() =>
  ["查看" + name.value + "干员配置", summary.value].filter(Boolean).join("，"),
);
const open = ref(false),
  preview = ref("");
watch(open, (value) => {
  if (value)
    preview.value = equipped.value?.code === "" ? "" : member.value.uniequip_id;
});
const failed = ref(false);
const potential = computed(() => member.value.potential_rank + 1);
const entry = computed(
  () => entries[member.value.tmpl_id || member.value.char_id],
);
const skill = computed(() => entry.value?.skills?.[member.value.skill_id]);
const valid = computed(
  () => member.value.skill_level >= 1 && member.value.skill_level <= 10,
);
const mastery = computed(() =>
  valid.value ? Math.max(0, member.value.skill_level - 7) : 0,
);
const fallback = computed(() => describeRecordSkill(member.value, props.chars));
const avatar = computed(() =>
  getCharAvatarUrl(encodeURIComponent(member.value.char_id)),
);
const choices = computed(() =>
  Object.entries(entry.value?.modules ?? {}).filter(([, item]) => item.code),
);
const equipped = computed(
  () => entry.value?.modules?.[member.value.uniequip_id],
);
const moduleLevel = computed(
  () => ["", "Ⅰ", "Ⅱ", "Ⅲ"][member.value.uniequip_level] || "等级待确认",
);
const equipment = computed(() => {
  if (!member.value.uniequip_id || equipped.value?.code === "") return "未装备";
  if (!equipped.value) return describeRecordEquipment(member.value);
  return `${equipped.value.name} · ${moduleLevel.value}`;
});
</script>
