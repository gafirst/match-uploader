import { isWorkerJob, WorkerJob } from "@/types/WorkerJob";
import { AutoUploadStatus, isAutoUploadStatus } from "@/types/autoUpload/AutoUploadStatus";

export interface AutoUploadMetadata {
  eventKey: string;
  lastStatus: AutoUploadStatus;
  lastStatusReason: string | null;
  lastWorkerJobId: string | null;
  lastWorkerJob: WorkerJob | null;
  lastMatchKey: string | null;
  lastMatchName: string | null;
  currentMatchKey: string | null;
  currentMatchName: string | null;
  missingLabels: string[];
  hasScore: boolean;
  createdAt: string;
  updatedAt: string;
}

export function isAutoUploadMetadata(x: unknown): x is AutoUploadMetadata {
  return x !== null &&
    typeof x === "object" &&
    "eventKey" in x &&
    "lastStatus" in x &&
    isAutoUploadStatus(x.lastStatus) &&
    "lastStatusReason" in x &&
    "lastWorkerJobId" in x &&
    "lastWorkerJob" in x &&
    isWorkerJob((x as AutoUploadMetadata).lastWorkerJob) &&
    "lastMatchKey" in x &&
    "lastMatchName" in x &&
    "currentMatchKey" in x &&
    "currentMatchName" in x &&
    "missingLabels" in x &&
    Array.isArray((x as AutoUploadMetadata).missingLabels) &&
    "hasScore" in x &&
    "createdAt" in x &&
    "updatedAt" in x;
}
