export type DoorAnswer = Readonly<Record<string, unknown>>;
export declare function workspacesView(): DoorAnswer;
export declare function workspacesPost(body: unknown): Promise<DoorAnswer>;
export declare function projectsPost(body: unknown): Promise<DoorAnswer>;
