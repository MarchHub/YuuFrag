import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { loadGithubContributors, prepareGithubContributors } from "../../.vitepress/plugins/GithubContributors.ts";

test("an unchanged revision retries a failed avatar once for all pages without fetching history", async t => {
    const cwd = process.cwd();
    const gitDir = execFileSync("git", ["rev-parse", "--absolute-git-dir"], { encoding: "utf8" }).trim();
    const revision = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
    const root = await mkdtemp(path.join(tmpdir(), "contributor-test-"));
    const oldGitDir = process.env.GIT_DIR;
    t.after(async () => {
        process.chdir(cwd);
        if (oldGitDir === undefined) delete process.env.GIT_DIR;
        else process.env.GIT_DIR = oldGitDir;
        delete process.env.TEST_CONTRIBUTORS_KEY;
        await rm(root, { recursive: true, force: true });
    });
    process.chdir(root);
    process.env.GIT_DIR = gitDir;
    process.env.TEST_CONTRIBUTORS_KEY = "test-only";
    const config = { owner: "example", repo: "example", apiBase: "https://api.invalid", tokenEnvKey: "TEST_CONTRIBUTORS_KEY" };
    let histories = 0;
    let avatars = 0;
    t.mock.method(globalThis, "fetch", async (input: string) => {
        const url = new URL(input);
        if (url.pathname.endsWith("/commits")) {
            histories++;
            assert.equal(url.searchParams.get("sha"), revision);
            return Response.json([{ author: { login: "demo", avatar_url: "https://example.invalid/avatar", html_url: "https://example.invalid/demo" } }]);
        }
        if (url.pathname === "/avatar") {
            avatars++;
            if (avatars === 1) return new Response(null, { status: 503 });
            return new Response(new Uint8Array([1]), { headers: { "Content-Type": "image/png" } });
        }
        return Response.json({});
    });
    await writeFile("a.md", "# A");
    await writeFile("b.md", "# B");
    const first = await prepareGithubContributors(config, revision);
    assert.equal(first["a.md"][0].avatar, "/contributors/demo.svg");
    await prepareGithubContributors(config, revision);
    const restored = await loadGithubContributors(config);
    assert.equal(histories, 2);
    assert.equal(avatars, 2);
    assert.equal(restored["a.md"][0].avatar, "/contributors/demo.png");
    assert.deepEqual(restored["a.md"], restored["b.md"]);
});
