import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type {
  BbPluginApi,
  PluginAgentConfiguration,
  PluginAgentConfigurationContext,
} from "@get-bb/plugin-sdk";
import plugin from "../server.js";
import {
  STORY_ROOM_SKILL_ID,
  isPathWithinRepo,
  isStoryRoomSessionInScope,
  selectStoryRoomSkills,
} from "../src/modules/scope/index.js";

function makeAgentContext(
  overrides: {
    projectId?: string;
    hostId?: string;
    path?: string | null;
    originPluginId?: string | null;
  } = {},
): PluginAgentConfigurationContext {
  return {
    thread: {
      id: "thr_test",
      title: "Test thread",
      parentThreadId: null,
      sourceThreadId: null,
    },
    project: {
      id: overrides.projectId ?? "proj_games",
      kind: "standard",
      name: "Mobile Games",
      gitRemoteUrl: null,
    },
    environment: {
      id: "env_test",
      name: null,
      path:
        overrides.path === undefined
          ? "/workspace/games/mobile-games/story-game"
          : overrides.path,
      branchName: null,
      workspaceProvisionType: "unmanaged",
    },
    host: {
      id: overrides.hostId ?? "host_main",
      name: "Work Server",
    },
    provider: {
      id: "claude-code",
      model: "claude-opus-4-6",
      capabilities: { supportsNativeUserQuestion: true },
    },
    origin: {
      kind: null,
      pluginId: overrides.originPluginId ?? null,
    },
    pluginMetadata: {},
  };
}

function createServerTestHarness(initialSettings: {
  repo: string;
  host: string;
  project?: string;
}) {
  let current = { ...initialSettings };
  const listeners: Array<
    (next: typeof current, prev: typeof current) => void
  > = [];
  let configureCallback:
    | ((ctx: PluginAgentConfigurationContext) => PluginAgentConfiguration)
    | null = null;

  const bb = {
    pluginId: "story-room",
    settings: {
      define() {
        return {
          async get() {
            return { ...current };
          },
          onChange(
            listener: (next: typeof current, prev: typeof current) => void,
          ) {
            listeners.push(listener);
          },
        };
      },
    },
    hosts: {
      experimental_client() {
        return {
          async call() {
            return {};
          },
        };
      },
    },
    onDispose() {},
    agents: {
      configure(
        fn: (ctx: PluginAgentConfigurationContext) => PluginAgentConfiguration,
      ) {
        configureCallback = fn;
      },
    },
    rpc: {
      register() {},
    },
    realtime: {
      publish() {},
    },
    sdk: {},
  } as unknown as BbPluginApi;

  return {
    bb,
    updateSettings(patch: Partial<typeof current>) {
      const prev = { ...current };
      current = { ...current, ...patch };
      for (const listener of listeners) {
        listener({ ...current }, prev);
      }
    },
    resolveAgent(ctx: PluginAgentConfigurationContext): PluginAgentConfiguration {
      assert.ok(configureCallback, "bb.agents.configure was not registered");
      return configureCallback(ctx);
    },
  };
}

describe("scope-matcher", () => {
  it("matches the configured repo root and nested subdirectories only", () => {
    const repo = "/workspace/games/mobile-games/story-game";
    assert.equal(isPathWithinRepo(repo, repo), true);
    assert.equal(isPathWithinRepo(`${repo}/story`, repo), true);
    assert.equal(isPathWithinRepo(`${repo}/studio/`, `${repo}/`), true);
    assert.equal(
      isPathWithinRepo("/workspace/games/mobile-games/story-game-2", repo),
      false,
    );
    assert.equal(
      isPathWithinRepo("/workspace/games/mobile-games/other-game", repo),
      false,
    );
    assert.equal(
      isPathWithinRepo("/workspace/products/web-apps/story-game", repo),
      false,
    );
  });

  it("normalizes Windows drive paths case-insensitively", () => {
    assert.equal(
      isPathWithinRepo(
        "C:\\Workspace\\Games\\Mobile-Games\\Story-Game\\story",
        "c:/workspace/games/mobile-games/story-game",
      ),
      true,
    );
    assert.equal(
      isPathWithinRepo(
        "D:\\Workspace\\Games\\Mobile-Games\\Story-Game\\story",
        "C:\\Workspace\\Games\\Mobile-Games\\Story-Game",
      ),
      false,
    );
  });

  it("fails closed when repo setting is empty except for plugin-spawned threads", () => {
    const regularCtx = makeAgentContext();
    assert.equal(
      isStoryRoomSessionInScope(regularCtx, { repo: "" }, "story-room"),
      false,
    );
    assert.deepEqual(
      selectStoryRoomSkills(regularCtx, { repo: "" }, "story-room"),
      [],
    );

    const spawnedCtx = makeAgentContext({
      originPluginId: "story-room",
      path: "/workspace/games/mobile-games/story-game/story",
    });
    assert.deepEqual(
      selectStoryRoomSkills(spawnedCtx, { repo: "" }, "story-room"),
      [STORY_ROOM_SKILL_ID],
    );
  });
});

describe("story-room server agent configuration", () => {
  it("loads story-room skill strictly in the configured game repo and updates live on settings change", async () => {
    const harness = createServerTestHarness({
      repo: "/workspace/games/mobile-games/story-game",
      host: "host_main",
      project: "proj_games",
    });
    await plugin(harness.bb);

    const inStorySection = harness.resolveAgent(
      makeAgentContext({
        projectId: "proj_games",
        hostId: "host_main",
        path: "/workspace/games/mobile-games/story-game/story",
      }),
    );
    assert.deepEqual(inStorySection.skills, [STORY_ROOM_SKILL_ID]);

    const inSiblingGame = harness.resolveAgent(
      makeAgentContext({
        projectId: "proj_games",
        hostId: "host_main",
        path: "/workspace/games/mobile-games/survivors-game",
      }),
    );
    assert.deepEqual(inSiblingGame.skills, []);

    const inWebProductWithSameBrand = harness.resolveAgent(
      makeAgentContext({
        projectId: "proj_products",
        hostId: "host_main",
        path: "/workspace/products/web-apps/story-game",
      }),
    );
    assert.deepEqual(inWebProductWithSameBrand.skills, []);

    const wrongHost = harness.resolveAgent(
      makeAgentContext({
        projectId: "proj_games",
        hostId: "host_other",
        path: "/workspace/games/mobile-games/story-game/story",
      }),
    );
    assert.deepEqual(wrongHost.skills, []);

    harness.updateSettings({
      repo: "/workspace/games/mobile-games/relocated-game",
    });

    const oldRepoAfterMove = harness.resolveAgent(
      makeAgentContext({
        projectId: "proj_games",
        hostId: "host_main",
        path: "/workspace/games/mobile-games/story-game/story",
      }),
    );
    assert.deepEqual(oldRepoAfterMove.skills, []);

    const newRepoAfterMove = harness.resolveAgent(
      makeAgentContext({
        projectId: "proj_games",
        hostId: "host_main",
        path: "/workspace/games/mobile-games/relocated-game/story",
      }),
    );
    assert.deepEqual(newRepoAfterMove.skills, [STORY_ROOM_SKILL_ID]);
  });
});
