export const STORY_ROOM_SKILL_ID = "story-room" as const;

export interface StoryRoomScopeSettings {
  readonly repo?: string;
  readonly host?: string;
  readonly project?: string;
}

export interface StoryRoomSessionContext {
  readonly project: { readonly id: string };
  readonly host: { readonly id: string };
  readonly environment: { readonly path: string | null };
  readonly origin: { readonly pluginId: string | null };
}

const WINDOWS_DRIVE_RE = /^[A-Za-z]:\//u;

export function normalizeScopePath(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const slashed = trimmed.replace(/\\/gu, "/").replace(/\/{2,}/gu, "/");
  if (slashed === "/") return "/";
  if (/^[A-Za-z]:\/$/u.test(slashed)) return slashed.toLowerCase();
  const stripped = slashed.replace(/\/+$/u, "");
  return WINDOWS_DRIVE_RE.test(stripped) ? stripped.toLowerCase() : stripped;
}

export function isPathWithinRepo(
  workspacePath: string | null | undefined,
  repoPath: string | null | undefined,
): boolean {
  if (!workspacePath || !repoPath) return false;
  const workspace = normalizeScopePath(workspacePath);
  const repo = normalizeScopePath(repoPath);
  if (!workspace || !repo) return false;
  if (workspace === repo) return true;
  const prefix = repo.endsWith("/") ? repo : `${repo}/`;
  return workspace.startsWith(prefix);
}

export function isStoryRoomSessionInScope(
  ctx: StoryRoomSessionContext,
  settings: StoryRoomScopeSettings,
  pluginId: string,
): boolean {
  if (pluginId && ctx.origin.pluginId === pluginId) return true;
  const repo = settings.repo?.trim() ?? "";
  if (!repo) return false;
  const host = settings.host?.trim() ?? "";
  if (host && ctx.host.id !== host) return false;
  const project = settings.project?.trim() ?? "";
  if (project && ctx.project.id !== project) return false;
  return isPathWithinRepo(ctx.environment.path, repo);
}

export function selectStoryRoomSkills(
  ctx: StoryRoomSessionContext,
  settings: StoryRoomScopeSettings,
  pluginId: string,
): readonly string[] {
  return isStoryRoomSessionInScope(ctx, settings, pluginId)
    ? [STORY_ROOM_SKILL_ID]
    : [];
}
