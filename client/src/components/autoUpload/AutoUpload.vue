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

      <p class="mb-2">
        Auto Upload will automatically upload the next match's videos when they're ready.
      </p>

      <MatchAutocompleteDropdown v-if="!autoUploadStore.isEnabled" class="mt-4" label="Starting match" v-model="selectedMatch" />
      <VAlert color="error" variant="tonal" density="compact" class="mb-4"
              v-if="!!autoUploadStore.changeStateError">
        {{ autoUploadStore.changeStateError }}
      </VAlert>

      <VAlert color="error" variant="tonal" density="compact"
              class="mb-2"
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
        v-if="autoUploadStore.isEnabled && !autoUploadStore.lastMetadata"
        variant="outlined"
        color="purple"
        density="compact"
        icon="mdi-loading mdi-spin"
        class="mb-2"
      >
        Auto Upload is enabled and a more detailed status will appear here in a minute or two
      </VAlert>


      <VAlert
        v-if="autoUploadStore.isEnabled && autoUploadStore.lastMetadata?.lastStatus === AutoUploadStatus.OK"
        variant="outlined"
        color="success"
        density="compact"
        icon="mdi-check-circle"
        class="mb-2"
      >
        <VAlertTitle>
          All uploads queued through {{ autoUploadStore.lastMetadata?.lastMatchName ?? "unknown match" }}
        </VAlertTitle>
        <p v-if="autoUploadStore.lastMetadata?.currentMatchName">
          Will check for {{ autoUploadStore.lastMetadata?.currentMatchName}} videos shortly
        </p>
        <p v-else>
          Auto Upload will keep checking periodically for more matches. If {{ autoUploadStore.lastMetadata.lastMatchName }} was the last match at this event, you can disable Auto Upload.
        </p>
      </VAlert>

      <VAlert
        v-if="autoUploadStore.isEnabled && autoUploadStore.lastMetadata?.lastStatus === AutoUploadStatus.WAITING_VIDEOS"
        variant="outlined"
        color="warning"
        density="compact"
        icon="mdi-label-outline"
        class="mb-2"
      >
        <VAlertTitle>
          Waiting for {{ autoUploadStore.lastMetadata?.currentMatchName }} videos
        </VAlertTitle>
        <p class="mb-2">Missing label{{ autoUploadStore.lastMetadata?.missingLabels.length > 1 ? "s" : "" }}: {{ autoUploadStore.lastMetadata?.missingLabels.join(", ") ?? "Unknown" }}</p>
        <p class="mb-2" v-if="autoRenameStore.hasWeakAssociations">
         Videos for this match might be pending in
          <!-- eslint-disable-next-line vue/singleline-html-element-content-newline -->
          <RouterLink to="/autoRename">Auto Rename</RouterLink>.
        </p>
        <p>
          If this is incorrect, go to
          <!-- eslint-disable-next-line vue/singleline-html-element-content-newline -->
          <RouterLink to="/settings">Settings</RouterLink>
          and remove any unnecessary playlist mappings.
        </p>
      </VAlert>

      <VAlert
        v-if="autoUploadStore.isEnabled && autoUploadStore.lastMetadata?.lastStatus === AutoUploadStatus.WAITING_SCORE"
        variant="outlined"
        color="warning"
        density="compact"
        icon="mdi-scoreboard-outline"
        class="mb-2"
      >
        <VAlertTitle>
          Waiting for {{ autoUploadStore.lastMetadata?.currentMatchName }} score to be posted
        </VAlertTitle>
      </VAlert>

      <VAlert
        v-if="autoUploadStore.isEnabled && autoUploadStore.lastMetadata?.lastStatus === AutoUploadStatus.ERROR"
        variant="outlined"
        color="error"
        density="compact"
        icon="mdi-alert-circle"
        class="mb-2"
      >
        <VAlertTitle>
          Auto Upload was disabled due to an error
        </VAlertTitle>
        <p class="mb-2">
          {{ autoUploadStore.lastMetadata?.lastStatusReason ?? "An unknown error occurred" }}
        </p>
        <p>
          Once you've resolved the error, press <strong>Enable Auto Upload</strong> below to try again.
        </p>
      </VAlert>

      <VBtn
        :disabled="!selectedMatch"
        :loading="autoUploadStore.changeStateLoading"
        v-if="!autoUploadStore.isEnabled"
        @click="autoUploadStore.enable(selectedMatch)"
      >Enable Auto Upload</VBtn>
      <VBtn
        class="mt-2"
        :loading="autoUploadStore.changeStateLoading"
        @click="autoUploadStore.disable()"
        v-else>
        Disable Auto Upload
      </VBtn>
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
import { useAutoRenameStore } from "@/stores/autoRename";

const selectedMatch = ref<string | null>(null);

const autoRenameStore = useAutoRenameStore();
const autoUploadStore = useAutoUploadStore();
autoUploadStore.initialize();
</script>



<style scoped>

</style>
