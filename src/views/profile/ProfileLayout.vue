<template>
  <SideMenuLayout
    :items="menu"
    :active-key="route.matched.at(-1)!.path"
    @select="router.push($event)"
  >
    <router-view />
  </SideMenuLayout>
</template>

<script setup lang="ts">
import { onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useProfileData } from "@/components/profile/composables/useProfileData";
import { ROUTES } from "@/constants/app";
import SideMenuLayout from "@/shared/components/ui/SideMenuLayout.vue";
import { useGamesStore } from "@/stores/useGamesStore";

const route = useRoute();
const router = useRouter();
const gamesStore = useGamesStore();
const { fetchProfileGameList } = useProfileData();
const menu = [
  { ...ROUTES.PROFILE_NETWORK, icon: "mdi-wifi" },
  { ...ROUTES.PROFILE_ACCOUNT, icon: "mdi-account-lock" },
  { ...ROUTES.PROFILE_ACKNOWLEDGEMENTS, icon: "mdi-heart" },
].map(({ path, name, icon }) => ({ key: path, name, icon, link: true }));

onMounted(async () => {
  await fetchProfileGameList();
  gamesStore.initializeGameListServerConnection();
});
</script>
