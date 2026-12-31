import { getSettings, setSetting } from "@src/services/SettingsService";
import { PlayoffsType } from "@src/models/PlayoffsType";
import MatchKey from "@src/models/MatchKey";
import { EnableAutoUploadResponse } from "@src/models/AutoUpload";
import { Match } from "@src/models/Match";
import type { WorkerPrismaClient } from "@src/worker";
import { AutoUploadMetadata, PrismaClient } from "@prisma/client";

// Functions in this file should not depend on anything in YouTubeService.ts or
// directly or indirectly depend on anything in server/src/index.ts (e.g., WorkerService.ts), as this
// causes the Express server to run on the worker

export async function getUnmetAutoUploadPrereqs(proposedMatchKey: MatchKey): Promise<string[]> {
  const {
    eventTbaCode,
    playoffsType,
  } = await getSettings();

  const result: string[] = [];

  if (playoffsType !== PlayoffsType.DoubleElimination) {
    result.push("Playoffs type must be double elimination")
  }

  if (proposedMatchKey.eventKey !== eventTbaCode) {
    result.push("Starting match key must be part of currently selected event");
  }

  return result;
}

export async function enableAutoUpload(prisma: PrismaClient | WorkerPrismaClient, startingMatchKey: MatchKey): Promise<EnableAutoUploadResponse> {
  const {
    autoUploadEnabled,
    eventTbaCode,
    playoffsType,
  } = await getSettings();

  if (autoUploadEnabled) {
    return {
      enabled: true
    }
  }

  const unmetPrereqs = await getUnmetAutoUploadPrereqs(startingMatchKey);
  const startingMatchObj = new Match(MatchKey.fromString(startingMatchKey.matchKey, playoffsType as PlayoffsType));

  const commonProps = {
    currentMatchKey: startingMatchKey.matchKey,
    currentMatchName: startingMatchObj.matchName,
  }

  if (!unmetPrereqs.length) {
    await prisma.autoUploadMetadata.upsert({
      where: {
        eventKey: eventTbaCode,
      },
      create: {
        eventKey: eventTbaCode,
        ...commonProps,
      },
      update: commonProps,
    })

    await setSetting("autoUploadEnabled", "true");

    return {
      enabled: true,
    }
  }

  return {
    enabled: false,
    unmetPrereqs,
  };
}

export async function getAutoUploadMetadata(prisma: PrismaClient | WorkerPrismaClient): Promise<AutoUploadMetadata | null> {
  const settings  = await getSettings();

  return await prisma.autoUploadMetadata.findUnique({
      where: {
        eventKey: settings.eventTbaCode
      },
      include: {
        lastWorkerJob: {
          include: {
            childJobs: true,
          },
        },
      },
    });
}
