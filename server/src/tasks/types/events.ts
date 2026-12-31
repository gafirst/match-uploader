export const WORKER_JOB_START = "worker:job:start";
export const WORKER_JOB_COMPLETE = "worker:job:complete";
export const AUTO_RENAME_ASSOCIATION_UPDATE = "autorename:association:update";
export const AUTO_UPLOAD_METADATA_UPDATE = "autoupload:metadata:update";

export interface CommonEvents {
  [WORKER_JOB_START]: {
    workerId: string;
    jobId: string;
    jobName: string;
    attempts: number;
    maxAttempts: number;
    payload: unknown;
  };
  [WORKER_JOB_COMPLETE]: {
    workerId: string | null;
    jobId: string;
    attempts: number;
    maxAttempts: number,
    payload: unknown;
    error: string;
    success: boolean;
  };
  [AUTO_RENAME_ASSOCIATION_UPDATE]: {
    eventKey: string;
    filePath: string;
  };
  [AUTO_UPLOAD_METADATA_UPDATE]: {
    eventKey: string;
    lastStatus: string;
    currentMatchKey: string | null;
    currentMatchName: string | null;
    missingLabels: string[];
    hasScore: boolean | null;
    lastWorkerJobId: string | null;
    createdAt: string;
    updatedAt: string;
  };
}

export interface ServerToClientEvents {
  worker: {
    event: keyof CommonEvents;
    data: CommonEvents[keyof CommonEvents];
  };
  autorename: {
    event: keyof CommonEvents;
    data: CommonEvents[keyof CommonEvents];
  };
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface ClientToServerEvents extends CommonEvents {
}

export function isWorkerJobStartEvent(x: unknown): x is CommonEvents[typeof WORKER_JOB_START] {
  return typeof x === "object" &&
    x !== null &&
    "workerId" in x &&
    "jobId" in x &&
    "jobName" in x &&
    "payload" in x &&
    "attempts" in x &&
    "maxAttempts" in x;
}

export function isWorkerJobCompleteEvent(x: unknown): x is CommonEvents[typeof WORKER_JOB_COMPLETE] {
  return typeof x === "object" &&
    x !== null &&
    "jobId" in x &&
    "attempts" in x &&
    "maxAttempts" in x &&
    "payload" in x &&
    "error" in x &&
    "success" in x;
}

export function isAutoRenameAssociationUpdateEvent(
  x: unknown,
): x is CommonEvents[typeof AUTO_RENAME_ASSOCIATION_UPDATE] {
  return typeof x === "object" &&
    x !== null &&
    "filePath" in x &&
    "eventKey" in x;
}

export function isAutoUploadMetadataUpdateEvent(
  x: unknown,
): x is CommonEvents[typeof AUTO_UPLOAD_METADATA_UPDATE] {
  return typeof x === "object" &&
    x !== null &&
    "eventKey" in x &&
    "lastStatus" in x &&
    "currentMatchKey" in x &&
    "currentMatchName" in x &&
    "missingLabels" in x &&
    "hasScore" in x &&
    "lastWorkerJobId" in x &&
    "createdAt" in x &&
    "updatedAt" in x;
}
