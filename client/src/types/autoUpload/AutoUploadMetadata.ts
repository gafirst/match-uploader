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
  console.log("Checking if object is AutoUploadMetadata:", x);
  console.log("x === null", x === null);
  console.log("typeof x === 'object'", typeof x === "object");
  console.log("'eventKey' in x", x !== null && "eventKey" in x);
  console.log("'lastStatus' in x", x !== null && "lastStatus" in x);
  console.log("isAutoUploadStatus(x.lastStatus)", x !== null && isAutoUploadStatus((x as AutoUploadMetadata).lastStatus));
  console.log("'lastStatusReason' in x", x !== null && "lastStatusReason" in x);
  console.log("'lastWorkerJobId' in x", x !== null && "lastWorkerJobId" in x);
  console.log("'lastWorkerJob' in x", x !== null && "lastWorkerJob" in x);
  console.log("isWorkerJob(x.lastWorkerJob)", x !== null && isWorkerJob((x as AutoUploadMetadata).lastWorkerJob));
  console.log("'lastMatchKey' in x", x !== null && "lastMatchKey" in x);
  console.log("'lastMatchName' in x", x !== null && "lastMatchName" in x);
  console.log("'currentMatchKey' in x", x !== null && "currentMatchKey" in x);
  console.log("'currentMatchName' in x", x !== null && "currentMatchName" in x);
  console.log("'missingLabels' in x", x !== null && "missingLabels" in x);
  console.log("Array.isArray(x.missingLabels)", x !== null && Array.isArray((x as AutoUploadMetadata).missingLabels));
  console.log("'hasScore' in x", x !== null && "hasScore" in x);
  console.log("'createdAt' in x", x !== null && "createdAt" in x);
  console.log("'updatedAt' in x", x !== null && "updatedAt" in x);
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
