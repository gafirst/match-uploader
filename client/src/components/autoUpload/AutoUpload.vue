<template>
  <VCard
    class="mt-2 mb-2"
    variant="outlined"
    color="purple"
  >
    <VCardTitle>
      <VIcon
        icon="mdi-clock-fast"
        class="mr-2"
      />Auto upload <VChip>Beta</VChip>
    </VCardTitle>
    <VCardText style="color: initial">
      <BetaFeedback class="mb-2" />

      Auto Upload will automatically upload the next match's videos when they're ready.

      <MatchAutocompleteDropdown v-if="!autoUploadStore.isEnabled" class="mt-4" label="Starting match" v-model="selectedMatch" />
      <VAlert color="error" variant="tonal" density="compact" class="mb-4"
              v-if="!!autoUploadStore.changeStateError">
        {{ autoUploadStore.changeStateError }}
      </VAlert>

      <AutoUploadEnabled :rounded="4" v-if="autoUploadStore.isEnabled" />

      <VAlert color="error" variant="tonal" density="compact"
              v-if="autoUploadStore.unmetPrereqs?.length">
        To enable Auto Upload, fix these issues:
        <VList style="background-color: initial">
          <TaskListItem
            v-for="requirement in autoUploadStore.unmetPrereqs"
            :key="requirement"
            :complete="false"
            density="compact"
          >
            {{ requirement }}
          </TaskListItem>
        </VList>

        Click Enable Auto Upload below to try again.
      </VAlert>

      <VAlert
        v-if="autoUploadStore.lastMetadata?.lastStatus === AutoUploadStatus.OK"
        variant="outlined"
        color="info"
        density="compact"
        icon="mdi-loading mdi-spin"
        class="mb-4"
      >
        FIXME: Add copy for OK state
      </VAlert>

      <VAlert
        v-if="autoUploadStore.isEnabled && autoUploadStore.lastMetadata?.lastStatus === AutoUploadStatus.WAITING_VIDEOS"
        variant="outlined"
        color="info"
        density="compact"
        icon="mdi-loading mdi-spin"
        class="mb-4"
      >
        FIXME: Add copy for WAITING_VIDEOS state <br />
        Missing labels: {{ autoUploadStore.lastMetadata?.missingLabels.join(", ") ?? "Unknown" }}
      </VAlert>

      <VBtn
        :disabled="!selectedMatch"
        :loading="autoUploadStore.changeStateLoading"
        v-if="!autoUploadStore.isEnabled"
        @click="autoUploadStore.enable(selectedMatch)"
      >Enable Auto Upload</VBtn>
      <VBtn
        class="mt-4"
        :loading="autoUploadStore.changeStateLoading"
        @click="autoUploadStore.disable()"
        v-else>
        Disable Auto Upload
      </VBtn>
      <p v-if="autoUploadStore.isEnabled && autoUploadStore.lastMetadata">
        Last status: {{ autoUploadStore.lastMetadata?.lastStatus}} <br />
        Full metadata: {{ JSON.stringify(autoUploadStore.lastMetadata) }}
      </p>
    </VCardText>
  </VCard>
</template>

<script setup lang="ts">
import BetaFeedback from "@/components/util/BetaFeedback.vue";
import MatchAutocompleteDropdown from "@/components/matches/MatchAutocompleteDropdown.vue";
import { useAutoUploadStore } from "@/stores/autoUpload";
import { ref } from "vue";
import TaskListItem from "@/components/util/TaskListItem.vue";
import { useSettingsStore } from "@/stores/settings";
import AutoUploadEnabled from "@/components/alerts/AutoUploadEnabled.vue";
import { LiveModeStatus } from "@/types/liveMode/LiveModeStatus";
import { AutoUploadStatus } from "@/types/autoUpload/AutoUploadStatus";

const selectedMatch = ref<string | null>(null);

const autoUploadStore = useAutoUploadStore();

const data = ref([
    {
      timestamp: "2024-01-01 12:00:00",
      match: "Qualification 2",
      result: "Uploaded 2 videos", // FIXME: Remove test data
    },
    {
      timestamp: "2024-01-01 12:05:00",
      match: "Qualification 3",
      status: "Pending"
    }
  ])
</script>



<style scoped>

</style>
