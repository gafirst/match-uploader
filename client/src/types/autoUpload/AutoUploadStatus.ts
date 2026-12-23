export enum AutoUploadStatus {
  OK = "OK",
  WAITING_SCORE = "WAITING_SCORE",
  WAITING_VIDEOS = "WAITING_VIDEOS",
  ERROR = "ERROR",
}

export function isAutoUploadStatus(x: unknown): x is AutoUploadStatus {
  return Object.values(AutoUploadStatus).includes(x as AutoUploadStatus);
}
