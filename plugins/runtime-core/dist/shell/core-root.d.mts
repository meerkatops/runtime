export interface CoreRootAnswer {
  readonly root: string;
  readonly version: string;
  readonly from: "RUNTIME_CORE_ROOT" | "CLAUDE_PLUGIN_ROOT" | "installed_plugins.json";
}

export function coreRoot(env?: Readonly<Record<string, string | undefined>>): Promise<CoreRootAnswer>;
