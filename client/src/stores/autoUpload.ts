import { acceptHMRUpdate, defineStore } from "pinia";
import { computed, ref } from "vue";
import { useSettingsStore } from "@/stores/settings";
import { socket } from "@/socket";
import { AutoUploadMetadata, isAutoUploadMetadata } from "@/types/autoUpload/AutoUploadMetadata";

export const useAutoUploadStore = defineStore("autoUpload", () => {
  const settingsStore = useSettingsStore();

  const changeStateLoading = ref(false);
  const changeStateError = ref<string | null>(null);
  const unmetPrereqs = ref<string[] | null>(null);

  const isEnabled = computed(() => settingsStore.settings?.autoUploadEnabled);
  const lastWsMetadata = ref<AutoUploadMetadata | null>(null);
  const lastServerMetadata = ref<AutoUploadMetadata | null>(null);

  async function initialize() {
    await getLastMetadata();
  }

  async function getLastMetadata() {
    const response = await fetch("/api/v1/autoUpload/metadata");

    if (!response.ok) {
      console.error("Unable to fetch last Auto Upload metadata");
      return;
    }

    const data = await response.json();

    if (!isAutoUploadMetadata(data)) {
      console.error("Invalid Auto Upload metadata received from server", data);
      return;
    }


    lastServerMetadata.value = data;
  }

  /**
   * Get the last Auto Upload metadata, preferring the data provided via the WebSocket if available
   */
  const lastMetadata = computed(() => {
    if (lastWsMetadata.value) {
      return lastWsMetadata.value;
    }

    if (lastServerMetadata.value) {
      return lastServerMetadata.value;
    }

    return null;
  });

  /**
   * Binds Socket.IO listeners
   *
   * Adapted from https://socket.io/how-to/use-with-vue#with-pinia
   */
  function bindEvents() {
    socket.on("autoupload", async (payload) => {
      console.log("Received autoupload event", payload.data);
      if (!isAutoUploadMetadata(payload.data)) {
        console.warn("Ignoring invalid autoupload event", payload);
        return;
      }

      lastWsMetadata.value = payload.data;
    });
  }

  function resetMetadata() {
    lastServerMetadata.value = null;
    lastWsMetadata.value = null;
  }

  async function enable(startingMatchKey: string | null) {
    if (!startingMatchKey) {
      console.error("Auto Upload enable called with null startingMatchKey");
      changeStateError.value = `Unable to enable Auto Upload`;
      return;
    }

    resetMetadata();

    changeStateLoading.value = true;

    const response = await fetch("/api/v1/autoUpload/enable", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        startingMatchKey,
      }),
    }).catch(error => {
      changeStateError.value = `Unable to enable Auto Upload: ${error}`;
      changeStateLoading.value = false;
      return null;
    });

    if (!response || !response.ok) {
      changeStateError.value = "Unable to enable Auto Upload";
      changeStateLoading.value = false;
      return;
    }

    const data = await response.json();

    if (!data.ok) {
      changeStateError.value = "Unable to enable Auto Upload";
      changeStateLoading.value = false;
    }

    if ("unmetPrereqs" in data && data.unmetPrereqs.length) {
      unmetPrereqs.value = data.unmetPrereqs;
    } else {
      unmetPrereqs.value = null;
    }

    await settingsStore.getSettings(false);
    changeStateLoading.value = false;
    await triggerNow(); // This is safe to trigger even if enabling Auto Upload failed, since Auto Upload is a no-op when it is disabled. It might trigger Auto Rename, but that's fine
  }

  async function disable() {
    changeStateLoading.value = true;
    const result = await settingsStore.saveSetting("autoUploadEnabled", false, "setting");

    if (typeof result === "string") {
      changeStateError.value = `Unable to disable Auto Upload: ${result}`;
    }

    changeStateLoading.value = false;

    resetMetadata();
  }

  const triggerNowError = ref("");
  const triggerNowLoading = ref(false);
  const triggerNowSuccess = ref(false);

  async function triggerNow() {
    triggerNowError.value = "";
    triggerNowSuccess.value = false;
    triggerNowLoading.value = true;
    const response = await fetch("/api/v1/worker/debug/autoUpload")
      .catch((error) => {
        triggerNowError.value = `Unable to trigger auto upload: ${error}`;
        triggerNowLoading.value = false;
        return null;
      });

    if (!response) {
      return;
    }

    if (!response.ok) {
      triggerNowError.value = "Unable to trigger auto upload";
      triggerNowLoading.value = false;
      return;
    }

    const data = await response.json();

    if (!data.success) {
      console.error("Failed to trigger auto upload", data);
      triggerNowError.value = "Unable to trigger auto upload";
      triggerNowLoading.value = false;
      return;
    }

    triggerNowLoading.value = false;
    triggerNowSuccess.value = true;
  }

  return {
    bindEvents,
    changeStateError,
    changeStateLoading,
    disable,
    enable,
    initialize,
    isEnabled,
    lastMetadata,
    unmetPrereqs,
    triggerNowError,
    triggerNowLoading,
    triggerNowSuccess,
    triggerNow,
  }
});

// Enable Pinia's hot module replacement feature
if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useAutoUploadStore, import.meta.hot));
}
