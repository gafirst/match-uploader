<template>
  <MainLayout style="overflow: hidden" />
</template>

<script setup lang="ts">
import MainLayout from "@/layouts/Main.vue";
import {useWorkerStore} from "@/stores/worker";
import { socket } from "@/socket";
import { useAutoRenameStore } from "@/stores/autoRename";
import { useAutoUploadStore } from "@/stores/autoUpload";

// TODO: Should we pull out websocket logic into its own store?
const workerStore = useWorkerStore();
const autoRenameStore = useAutoRenameStore();
const autoUploadStore = useAutoUploadStore();

// Adapted from https://socket.io/how-to/use-with-vue#with-pinia
// remove any existing listeners (after a hot module replacement)
socket.off();

// TODO: Unify websocket connection monitoring in the future
workerStore.bindEvents();
autoRenameStore.bindEvents();
autoUploadStore.bindEvents();

</script>

<style>
  @import "style/global.css";
</style>
