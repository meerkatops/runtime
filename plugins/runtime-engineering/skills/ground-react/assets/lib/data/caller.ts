import "server-only";

export interface Caller {
  readonly id: string;
}

/** Null refuses every write until sign-in is wired in here. Verify the session cookie; never trust that one is present. */
export function readCaller(): Promise<Caller | null> {
  return Promise.resolve(null);
}
