<template>
  <VAlert
    v-if="!settingsStore.isFirstLoad && settingsStore.settings?.autoRenameEnabled"
    color="success"
    variant="tonal"
    density="comfortable"
    :rounded="props.rounded ?? 0"
    icon="mdi-auto-mode"
  >
    <template #text>
      <strong>Auto Rename is enabled.</strong> It will trigger periodically until disabled, even if you close this window.
    </template>
  </VAlert>
</template>
<script lang="ts" setup>
import {useSettingsStore} from "@/stores/settings";

const settingsStore = useSettingsStore();
settingsStore.getSettings();

interface IProps {
  rounded?: number;
}
const props = defineProps<IProps>();
</script>
