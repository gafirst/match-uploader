import { ClientToServerEvents, isAutoUploadMetadataUpdateEvent } from "@src/tasks/types/events";
import { Socket } from "socket.io";
import logger from "jet-logger";
import { prisma } from "@src/server";

export async function processAutoUploadMetadataEvent(
  event: keyof ClientToServerEvents,
  data: ClientToServerEvents[typeof event],
  socket: Socket,
) {
  try {
    if (!isAutoUploadMetadataUpdateEvent(data)) {
      logger.warn(`Dropping invalid ${event} event: ${JSON.stringify(data)}`);
      return;
    }

    const augmentedMetadata = await prisma.autoUploadMetadata.findUnique({
      where: {
        eventKey: data.eventKey,
      },
      include: {
        lastWorkerJob: {
          include: {
            childJobs: true,
          },
        },
      },
    });

    socket.broadcast.emit("autoupload", {
      event,
      data: augmentedMetadata,
    });
  } catch (e) {
    logger.err(`Error handling ${event} event: ${e}`);
  }
}