// Shared by the server and the browser, so reading and writing stay in lib/data/notice.ts.

export interface Notice {
  readonly text: string;
}

export const MAX_NOTICE_CHARS = 200;

export type NoticeFailure = "signed-out" | "invalid-text";
