<template>
  <div class="container w-full md:max-w-4xl mx-auto">
    <div class="flex items-start">
      <nav class="hidden md:block shrink-0" aria-label="页面分区">
        <ul class="menu w-12 md:w-[10rem] rounded-box shadow-md mr-4 space-y-2 font-bold s-pro">
          <li v-for="item in items" :key="item.key">
            <component
              :is="item.link ? RouterLink : 'button'"
              v-bind="
                item.link
                  ? { to: item.key }
                  : {
                      type: 'button',
                      disabled: item.disabled,
                      'aria-pressed': activeKey === item.key,
                      onClick: () => emit('select', item.key),
                    }
              "
              class="flex items-center space-x-2"
              :class="{ 'menu-active': activeKey === item.key }"
            >
              <Icon :icon="item.icon" class="w-6 h-6" aria-hidden="true" />
              <span>{{ item.name }}</span>
            </component>
          </li>
        </ul>
      </nav>

      <div class="min-w-0 grow shadow-md py-1 px-5 rounded-box touch-pan-y">
        <div v-if="activeIndex >= 0" class="md:hidden mb-3">
          <MobileSwipeMenuHeader
            :active-title="items[activeIndex].name"
            :active-index="activeIndex"
            :items="items"
            axis="x"
            swipe-text="左右滑动"
            @select="emit('select', items[$event].key)"
          />
        </div>
        <div class="grid grid-cols-1">
          <transition :name="transitionName">
            <div :key="activeKey" class="col-start-1 row-start-1 min-w-0">
              <slot />
            </div>
          </transition>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts" generic="Key extends string">
import { Icon } from "@iconify/vue";
import { computed, ref, watch } from "vue";
import { RouterLink } from "vue-router";
import {
  useSwipeNavigation,
  type HorizontalSwipeDirection,
} from "@/shared/composables/useSwipeNavigation";
import MobileSwipeMenuHeader from "./MobileSwipeMenuHeader.vue";

const props = defineProps<{
  items: { key: Key; name: string; icon: string; link?: boolean; disabled?: boolean }[];
  activeKey: Key;
}>();
const emit = defineEmits<{ select: [key: Key] }>();
const activeIndex = computed(() => props.items.findIndex((item) => item.key === props.activeKey));
const transitionName = ref("slide-left-fade");
watch(activeIndex, (next, previous) => {
  transitionName.value = next > previous ? "slide-left-fade" : "slide-right-fade";
});

useSwipeNavigation<HorizontalSwipeDirection>({
  axis: "x",
  onSwipe(direction) {
    if (activeIndex.value < 0) return;
    const next = props.items[activeIndex.value + (direction === "left" ? 1 : -1)];
    if (next && !next.disabled) emit("select", next.key);
  },
});
</script>

<style scoped>
.menu :is(a, button):focus-visible {
  outline: 2px solid currentColor;
  outline-offset: -2px;
}

.slide-left-fade-enter-active,
.slide-left-fade-leave-active,
.slide-right-fade-enter-active,
.slide-right-fade-leave-active {
  transition:
    transform 0.42s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.32s ease;
}

.slide-left-fade-enter-from,
.slide-right-fade-leave-to {
  transform: translateX(2.5rem);
  opacity: 0;
}

.slide-left-fade-leave-to,
.slide-right-fade-enter-from {
  transform: translateX(-2.5rem);
  opacity: 0;
}
</style>
