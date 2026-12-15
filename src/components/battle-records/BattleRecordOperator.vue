<template>
  <button
    type="button"
    class="relative block size-11 cursor-pointer rounded-lg bg-base-content/10 hover:ring-2 hover:ring-info focus-visible:outline-info"
    :aria-label="label"
    :title="label"
    @click="open = true"
  >
    <img
      v-if="!failed.has(avatar)"
      :src="avatar"
      loading="lazy"
      alt=""
      class="size-full rounded-lg object-cover"
      :class="{ 'grayscale opacity-60': check.status === 'missing' }"
      @error="failed.add(avatar)"
    />
    <span v-else class="block truncate text-xs">{{ name }}</span>
    <span
      v-if="chars !== null"
      role="img"
      :aria-label="summary"
      class="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full border-2 border-base-100 text-xs font-black text-black"
      :class="badges[check.status].color"
      >{{ badges[check.status].symbol }}</span
    >
  </button>
  <AdaptiveDialog v-if="open" v-model:open="open" :title="`${name} · 录像配置`">
    <div class="space-y-3 overflow-y-auto p-4">
      <div
        class="operator flex flex-col gap-2 rounded-xl border border-white/10 p-3"
      >
        <span class="flex w-full items-center gap-1 md:gap-2">
          <img
            v-if="!failed.has(avatar)"
            :src="avatar"
            loading="lazy"
            alt=""
            class="portrait rounded-field"
            @error="failed.add(avatar)"
          />
          <span class="min-w-0"
            ><strong class="block break-all text-base">{{ name }}</strong>
            <span class="mt-1 flex items-center gap-1">
              <span class="level"><small>LV</small>{{ member.level }}</span>
              <b
                class="text-warning italic"
                :aria-label="`精英${member.evolve_phase}`"
                >{{ ["E0", "Ⅰ", "Ⅱ"][member.evolve_phase] ?? "?" }}</b
              >
              <svg
                v-if="potential >= 1 && potential <= 6"
                class="size-6"
                :class="{ full: potential === 6 }"
                viewBox="0 0 100 100"
                role="img"
                :aria-label="`潜能${potential}`"
              >
                <title>潜能{{ potential }}</title>
                <path
                  v-for="(d, i) in star"
                  :key="d"
                  :d="d"
                  :fill="
                    i >= potential
                      ? '#787878'
                      : i === potential - 1 && potential > 1
                        ? '#39afff'
                        : 'white'
                  "
                  stroke="#333"
                  stroke-width="1"
                />
              </svg> </span
          ></span>
        </span>
        <span
          class="flex min-h-12 w-full items-center gap-1 text-xs md:gap-2 md:text-sm"
        >
          <img
            v-if="icon && !failed.has(icon)"
            :src="icon"
            alt=""
            loading="lazy"
            class="size-8 shrink-0 rounded-field md:size-11"
            @error="failed.add(icon)"
          />
          <span class="min-w-0 break-all"
            ><span class="block">{{ skill?.name ?? fallback }}</span>
            <span v-if="skill"
              ><b class="text-warning">S{{ skill.slot }}</b> RANK
              <b>{{ valid ? Math.min(7, member.skill_level) : "?" }}</b></span
            ></span
          >
          <svg
            v-if="mastery"
            class="ml-auto size-6 shrink-0"
            viewBox="0 0 48 44"
            role="img"
            :aria-label="`专精${mastery}阶`"
          >
            <title>专精{{ mastery }}阶</title>
            <path
              fill="#292828"
              stroke="#ccc"
              stroke-width="2"
              d="M24 2L47 42H1Z"
            />
            <g
              v-for="angle in [0, 120, 240].slice(0, mastery)"
              :key="angle"
              :transform="`rotate(${angle} 24 28)`"
            >
              <path fill="white" stroke="#aaa" d="M24 3L13 22H35Z" />
              <path fill="#bd281c" d="M24 4L19 13H29Z" />
            </g>
          </svg>
        </span>
        <span class="mt-auto flex w-full items-center gap-1 break-all text-xs">
          <template v-if="equipped?.code">
            <b
              class="shrink-0 rounded border border-[#a9ddeb]/60 px-1 text-[#b9e3f4]"
              >{{ equipped.code }}</b
            >
            {{ equipped.name }}
            <span class="ml-auto text-[#a9ddeb]">{{ moduleLevel }}</span>
          </template>
          <template v-else>{{ equipment }}</template>
        </span>
      </div>
      <div v-if="chars !== null" class="flex flex-wrap gap-2 text-xs">
        <template v-if="check.status === 'short'">
          <span
            v-for="dimension in check.dimensions"
            :key="dimension"
            class="badge badge-sm border-0 bg-amber-400/15 text-amber-400"
          >
            <Icon icon="mdi-alert-circle-outline" aria-hidden="true" />{{
              dimension
            }}<span class="sr-only">不足</span>
          </span>
        </template>
        <span
          v-else-if="check.status !== 'unknown'"
          class="badge badge-sm border-0 text-black"
          :class="badges[check.status].color"
        >
          {{ badges[check.status].symbol }} {{ summary }}
        </span>
        <span
          v-for="reason in check.unknowns"
          :key="reason"
          class="badge badge-sm badge-ghost"
        >
          <Icon icon="mdi-help-circle-outline" aria-hidden="true" />{{ reason
          }}<span class="sr-only">待确认</span>
        </span>
      </div>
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
<script lang="ts">
const star = [
  "M7 50H85L97 59H20Z",
  "M3 55L54 18H70L19 55Z",
  "M80 4L55 79L49 65L67 14Z",
  "M48 95L25 23L37 32L54 80Z",
  "M19 3L70 40L75 55L25 18Z",
] as const;
</script>
<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Icon } from "@iconify/vue";
import AdaptiveDialog from "@/shared/components/overlay/AdaptiveDialog.vue";
import type { MemberCheck } from "@/utils/battleRecordCompatibility";
import { assets } from "@/services/assets";
import type { ApiGameChar } from "@/shared/types/api";
import { getArkResourceUrl, getCharAvatarUrl } from "@/utils/resource";
import {
  describeRecordSkill,
  describeRecordEquipment,
} from "@/utils/battleRecordPresentation";
import catalog from "@/utils/battleRecordCatalog.json";
// closure-studio/ArknightsGamedataPure c087cb6f：按形态与技能、模组 ID 查找，不以名称推断。
type Entry = {
  skills: Record<string, { slot: number; name: string; icon: string }>;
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
  short: { symbol: "!", color: "bg-amber-400" },
  unknown: { symbol: "?", color: "bg-gray-300" },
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
      return props.chars ? check.unknowns.join("、") + "待确认" : "";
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
const failed = ref(new Set<string>());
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
const icon = computed(() => {
  const id = skill.value?.icon || member.value.skill_id;
  return id
    ? getArkResourceUrl(`skills/skill_icon_${encodeURIComponent(id)}`)
    : "";
});
const choices = computed(() =>
  Object.entries(entry.value?.modules ?? {}).filter(([, item]) => item.code),
);
const equipped = computed(
  () => entry.value?.modules?.[member.value.uniequip_id],
);
const moduleLevel = computed(
  () => ["", "Ⅰ", "Ⅱ", "Ⅲ"][member.value.uniequip_level] || "等级待确认",
);
const equipment = computed(() =>
  member.value.uniequip_id && !equipped.value
    ? describeRecordEquipment(member.value)
    : "未装备",
);
</script>
<style scoped>
.operator {
  container-type: inline-size;
  background: linear-gradient(120deg, #302d29, #242321);
}
.portrait {
  width: min(38cqi, 74px);
  flex-shrink: 0;
  aspect-ratio: 1;
  object-fit: cover;
}
.level {
  display: grid;
  place-content: center;
  text-align: center;
  border: 2px solid #edc477;
  border-radius: 50%;
  width: 40px;
  height: 40px;
  font: bold 16px/1 Arial;
}
.level small {
  font-size: 8px;
}
.full {
  filter: drop-shadow(0 0 2px #82cffa);
}
@container (max-width:185px) {
  .portrait {
    width: min(34cqi, 45px);
    height: 54px;
  }
  .level {
    height: 31px;
    width: 31px;
    font-size: 13px;
  }
  .operator svg {
    width: 20px;
  }
  .operator strong {
    font-size: 13px;
  }
}
</style>
