<template>
  <SideMenuLayout :items="menu" :active-key="activeKey" @select="activeKey = $event">
    <component :is="components[activeKey]" />
  </SideMenuLayout>
</template>

<script setup lang="ts">
import { ref } from "vue";
import SystemConfig from "@/components/admin/SystemConfig.vue";
import UserManagement from "@/components/admin/UserManagement.vue";
import SideMenuLayout from "@/shared/components/ui/SideMenuLayout.vue";

const components = { systemConfig: SystemConfig, userManagement: UserManagement };
const menu = [
  { key: "systemConfig" as const, name: "后台设置", icon: "mdi-tune-variant" },
  { key: "userManagement" as const, name: "用户管理", icon: "mdi-account-cog" },
];
const activeKey = ref<keyof typeof components>(menu[0].key);
</script>
