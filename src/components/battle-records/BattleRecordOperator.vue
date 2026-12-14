<template>
  <button
    type="button"
    class="operator flex h-full w-full flex-col gap-2 rounded-[9px] border border-white/10 p-[7px] text-left hover:border-info focus-visible:outline-info md:p-[11px]"
    :aria-label="`查看${name}干员配置`"
    @click="open = true"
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
    <span
      v-if="member.uniequip_id"
      class="mt-auto flex w-full items-center gap-1 break-all text-xs"
    >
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
  </button>
  <AdaptiveDialog v-if="open" v-model:open="open" :title="`${name} · 录像配置`">
    <div class="space-y-3 p-4">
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
        <p class="text-sm">仅供对照，不改变录像或采用配置。</p>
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
import type { BattleRecordMember } from "@/shared/types/battleRecord";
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
  member: BattleRecordMember;
  name: string;
  chars: ApiGameChar[] | null;
}>();
const open = ref(false),
  preview = ref("");
watch(open, (value) => {
  if (value)
    preview.value = equipped.value?.code === "" ? "" : props.member.uniequip_id;
});
const failed = ref(new Set<string>());
const star = [
  "M7 50H85L97 59H20Z",
  "M3 55L54 18H70L19 55Z",
  "M80 4L55 79L49 65L67 14Z",
  "M48 95L25 23L37 32L54 80Z",
  "M19 3L70 40L75 55L25 18Z",
];
const potential = computed(() => props.member.potential_rank + 1);
const entry = computed(
  () => entries[props.member.tmpl_id || props.member.char_id],
);
const skill = computed(() => entry.value?.skills?.[props.member.skill_id]);
const valid = computed(
  () => props.member.skill_level >= 1 && props.member.skill_level <= 10,
);
const mastery = computed(() =>
  valid.value ? Math.max(0, props.member.skill_level - 7) : 0,
);
const fallback = computed(() => describeRecordSkill(props.member, props.chars));
const avatar = computed(() =>
  getCharAvatarUrl(encodeURIComponent(props.member.char_id)),
);
const icon = computed(() => {
  const id = skill.value?.icon || props.member.skill_id;
  return id
    ? getArkResourceUrl(`skills/skill_icon_${encodeURIComponent(id)}`)
    : "";
});
const choices = computed(() =>
  Object.entries(entry.value?.modules ?? {}).filter(([, item]) => item.code),
);
const equipped = computed(
  () => entry.value?.modules?.[props.member.uniequip_id],
);
const moduleLevel = computed(
  () => ["", "Ⅰ", "Ⅱ", "Ⅲ"][props.member.uniequip_level] || "等级待确认",
);
const equipment = computed(() => {
  if (!props.member.uniequip_id || equipped.value?.code === "") return "未装备";
  if (!equipped.value) return describeRecordEquipment(props.member);
  return `${equipped.value.name} · ${moduleLevel.value}`;
});
</script>
<style scoped>
.operator {
  container-type: inline-size;
  background: linear-gradient(120deg, #302d29, #242321);
  cursor: pointer;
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
