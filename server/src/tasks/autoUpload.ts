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
import { AutoUploadMetadata, AutoUploadStatus, WorkerJob } from "@prisma/client";
import { queueJob } from "@src/util/queueJob";
import { getUnmetAutoUploadPrereqs } from "@src/services/AutoUploadService";
import { TbaMatchSimple } from "@src/models/theBlueAlliance/tbaMatchesSimpleApiResponse";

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

async function disableAutoUploadWithStatus(status: AutoUploadStatus, eventKey: string, lastWorkerJobId: string, message: string) {
  await setSetting("autoUploadEnabled", "false");

  const commonProps = {
    lastMatchKey: null,
    lastMatchName: null,
    currentMatchKey: null,
    currentMatchName: null,
    missingLabels: [],
    lastStatus: status,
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

async function setAutoUploadStatus(status: AutoUploadStatus, eventKey: string, lastWorkerJobId: string, message: string | null = null) {
  await prisma.autoUploadMetadata.update({
    where: {
      eventKey,
    },
    data: {
      lastStatus: status,
      lastStatusReason: message,
      lastWorkerJobId,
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

  await triggerAutoRename(addJob, job.id);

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

  const metadata = await prisma.autoUploadMetadata.findUnique({
    where: {
      eventKey: eventTbaCode,
    },
  });

  if (!metadata) {
    throw new Error("No Auto Upload metadata found for event; it should have been created automatically when Auto Upload was enabled");
  }

  let shouldRecomputeNextMatch = false;
  if (!metadata.currentMatchKey) {
    if (!metadata.lastMatchKey) {
      return await disableAutoUploadWithStatus(AutoUploadStatus.ERROR, eventTbaCode, job.id, "No current or previous match info available");
    }

    shouldRecomputeNextMatch = true;
  }

  let currentMatchKey: MatchKey;
  let currentMatch: TbaMatchSimple;
  let currentMatchObj: Match;

  if (shouldRecomputeNextMatch && metadata.lastMatchKey) {
    const candidateMatch = await getNextMatch(MatchKey.fromString(metadata.lastMatchKey, playoffsType as PlayoffsType));
    if (candidateMatch) {
      currentMatchKey = MatchKey.fromString(candidateMatch.key, playoffsType as PlayoffsType);
      currentMatch = candidateMatch;
      currentMatchObj = new Match(currentMatchKey);
    } else {
      return setAutoUploadStatus(AutoUploadStatus.OK, eventTbaCode, job.id);
    }
  } else if (metadata.currentMatchKey) {
    currentMatchKey = MatchKey.fromString(metadata.currentMatchKey, playoffsType as PlayoffsType);
    currentMatch = await getMatch(currentMatchKey);
    currentMatchObj = new Match(currentMatchKey);
  } else {
    return await disableAutoUploadWithStatus(AutoUploadStatus.ERROR, eventTbaCode, job.id, "Unable to determine current match");
  }

  const unmetPrereqs = await getUnmetAutoUploadPrereqs(currentMatchKey);
  if (unmetPrereqs.length) {
    return await disableAutoUploadWithStatus(AutoUploadStatus.ERROR, eventTbaCode, job.id, `Prerequisites no longer met: ${unmetPrereqs.join(", ")}`);
  }

  const hasScore: boolean | null = matchIsScored(currentMatch);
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

    if (missingLabels.size) {
      nextStatus = AutoUploadStatus.WAITING_VIDEOS;
    } else if (!hasScore) {
      nextStatus = AutoUploadStatus.WAITING_SCORE;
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

  const result: Partial<AutoUploadMetadata> = {
    hasScore,
    missingLabels: Array.from(missingLabels),
    lastMatchKey: currentMatchKey.matchKey,
    lastMatchName: currentMatchObj.matchName,
    currentMatchKey: nextMatchObj?.key.matchKey ?? null,
    currentMatchName: nextMatchObj?.matchName ?? null,
    lastWorkerJobId: job.id,
    lastStatus: nextStatus,
  };

  if (!result.currentMatchKey) {
    result.hasScore = null;
    result.missingLabels = [];
  }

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