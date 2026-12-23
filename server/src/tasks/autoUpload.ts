import type { AddJobFunction, JobHelpers } from "graphile-worker";
import { getSettings, getYouTubePlaylists, setSetting } from "@src/services/SettingsService";
import { assertIsCronPayload, type CronPayload } from "@src/tasks/types/cronPayload";
import { prisma, workerIo } from "@src/worker";
import MatchKey from "@src/models/MatchKey";
import { PlayoffsType } from "@src/models/PlayoffsType";
import {
  generateMatchVideoDescription,
  getLocalVideoFilesForMatch,
  getMatch,
  getNextMatch,
  matchIsScored,
} from "@src/services/MatchesService";
import { getExpectedVideoLabels } from "@src/models/YouTubePlaylists";
import { queueYouTubeVideoUpload } from "@src/services/YouTubeService";
import { YouTubeVideoPrivacy } from "@src/models/YouTubeVideoPrivacy";
import { Match } from "@src/models/Match";
import { AutoUploadStatus, WorkerJob } from "@prisma/client";
import { queueJob } from "@src/util/queueJob";
import { getUnmetAutoUploadPrereqs } from "@src/services/AutoUploadService";

export interface AutoUploadCronPayload {
  _cron: CronPayload;
  manualTrigger?: boolean;
}

function assertIsAutoRenameCronPayload(payload: unknown): asserts payload is AutoUploadCronPayload {
  if (payload === null) {
    throw new Error(`Invalid payload (null): ${JSON.stringify(payload)}`);
  } else if (typeof payload === "undefined") {
    throw new Error(`Invalid payload (undefined): ${JSON.stringify(payload)}`);
  }
  assertIsCronPayload((payload as unknown as AutoUploadCronPayload)._cron);
}

async function disableAutoUploadWithError(eventKey: string, lastWorkerJobId: string, message: string) {
  await setSetting("autoUploadEnabled", "false");

  const commonProps = {
    lastMatchKey: null,
    lastMatchName: null,
    currentMatchKey: null,
    currentMatchName: null,
    missingLabels: [],
    lastStatus: AutoUploadStatus.ERROR,
    lastStatusReason: message,
    lastWorkerJobId,
    hasScore: null,
  }

  await prisma.autoUploadMetadata.upsert({
    where: {
      eventKey,
    },
    create: {
      eventKey,
      ...commonProps,
    },
    update: {
      ...commonProps,
    },
  });
}

async function triggerAutoRename(addJob: AddJobFunction, jobId: string) {
  const { autoRenameEnabled } = await getSettings();

  if (autoRenameEnabled) {
    await queueJob(
      prisma,
      addJob,
      workerIo,
      "Triggered via autoUpload",
      "autoRename",
      {
        _cron: {
          ts: new Date().toISOString(),
          backfill: false,
        },
        manualTrigger: true,
      },
      {
        maxAttempts: 1,
        jobKey: "autoRename-autoUpload-trigger",
      },
      jobId,
    );
  }
}

async function triggerAutoUpload(addJob: AddJobFunction, jobId: string) {
    await queueJob(
      prisma,
      addJob,
      workerIo,
      `Triggered via autoUpload #${jobId}`,
      "autoUpload",
      {
        _cron: {
          ts: new Date().toISOString(),
          backfill: false,
        },
        manualTrigger: true,
      },
      {
        maxAttempts: 1,
        jobKey: "autoUpload",
      },
      jobId,
    );
}

export async function autoUpload(payload: unknown, {
  logger,
  addJob,
  job,
}: JobHelpers): Promise<void> {
  logger.info(JSON.stringify(payload));
  assertIsAutoRenameCronPayload(payload);

  const {
    autoUploadEnabled,
    eventName,
    eventTbaCode,
    playoffsType,
    youTubeVideoPrivacy,
  } = await getSettings();

  let nextStatus: AutoUploadStatus = AutoUploadStatus.OK;

  if (!autoUploadEnabled && !payload.manualTrigger) {
    logger.debug("Auto Upload is disabled, skipping");
    return;
  }

  const currentAutoUploadMetadata = await prisma.autoUploadMetadata.findUnique({
    where: {
      eventKey: eventTbaCode,
    },
  });

  if (!currentAutoUploadMetadata) {
    throw new Error("No Auto Upload metadata found for event; it should have been created automatically when Auto Upload was enabled");
  }

  if (!currentAutoUploadMetadata.currentMatchKey) {
    return await disableAutoUploadWithError(eventTbaCode, job.id, "Current match not set for Auto Upload; it should have been set when Auto Upload was enabled");
  }

  const currentMatchKey = MatchKey.fromString(currentAutoUploadMetadata.currentMatchKey, playoffsType as PlayoffsType);
  const currentMatch = await getMatch(currentMatchKey);
  const currentMatchObj = new Match(currentMatchKey);

  const unmetPrereqs = await getUnmetAutoUploadPrereqs(currentMatchKey);
  if (unmetPrereqs.length) {
    return await disableAutoUploadWithError(eventTbaCode, job.id, `Prerequisites no longer met: ${unmetPrereqs.join(", ")}`);
  }

  const hasScore = matchIsScored(currentMatch);
  const videos = await getLocalVideoFilesForMatch(currentMatchKey, false);

  const expectedLabels = getExpectedVideoLabels(await getYouTubePlaylists());
  const actualLabels = new Set(videos.map(video => video.videoLabel?.toLowerCase() ?? "unlabeled"));
  const missingLabels = expectedLabels.difference(actualLabels);

  if (missingLabels) {
    logger.info(`Missing labels: ${JSON.stringify(Array.from(missingLabels))}`);
  }

  let nextMatch = await getNextMatch(currentMatchKey);
  let nextMatchObj: Match | null = null;
  if (nextMatch) {
    nextMatchObj = new Match(MatchKey.fromString(nextMatch.key, playoffsType as PlayoffsType));
  }

  if (!hasScore || missingLabels.size) {
    nextMatch = currentMatch;
    nextMatchObj = currentMatchObj;

    if (!hasScore) {
      nextStatus = AutoUploadStatus.WAITING_SCORE;
    } else {
      nextStatus = AutoUploadStatus.WAITING_VIDEOS;
    }
  } else {
    const description = await generateMatchVideoDescription(currentMatchObj, eventName);

    for (const video of videos) {
      if (video.isUploaded) {
        logger.info(`Video ${video.path} has already been uploaded, skipping`);
        continue;
      }

      await queueYouTubeVideoUpload(
        video.videoType,
        video.videoTitle,
        description,
        video.path,
        youTubeVideoPrivacy as YouTubeVideoPrivacy,
        currentMatchKey,
        eventTbaCode,
        video.videoLabel ?? "unlabeled",
        false,
        prisma,
        addJob,
        workerIo,
        job.id,
      );
    }
  }
  await triggerAutoRename(addJob, job.id);

  const result = {
    hasScore,
    missingLabels: Array.from(missingLabels),
    lastMatchKey: currentMatchKey.matchKey,
    lastMatchName: currentMatchObj.matchName,
    currentMatchKey: nextMatchObj?.key.matchKey ?? null,
    currentMatchName: nextMatchObj?.matchName ?? null,
    lastWorkerJobId: job.id,
    lastStatus: nextStatus,
  };

  await prisma.autoUploadMetadata.upsert({
    where: {
      eventKey: eventTbaCode,
    },
    create: {
      eventKey: eventTbaCode,
      ...result,
    },
    update: {
      ...result,
    },
  });

  if (nextStatus === AutoUploadStatus.OK) {
    await triggerAutoUpload(addJob, job.id);
  }
}