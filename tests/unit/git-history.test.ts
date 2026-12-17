import assert from "node:assert/strict";
import test from "node:test";
import { parsePageHistory } from "../../.vitepress/theme/utilities/gitinfo.ts";
import { changedPages } from "../../.vitepress/plugins/GithubContributors.ts";

test("Git history retains the latest edit in log order, including Unicode and spaces", () => {
    const log = [":200", "\nposts/图形学/A B.md", "index.md", ":300", "\nindex.md", "tags/[tag].md", ""].join("\0");
    assert.deepEqual([...parsePageHistory(log)], [
        ["posts/图形学/A B.md", 200000],
        ["index.md", 200000],
        ["tags/[tag].md", 300000],
    ]);
    assert.equal(parsePageHistory("").size, 0);
});

test("missing or invalid contributor cache revisions require a full refresh", () => {
    assert.equal(changedPages(undefined, "a".repeat(40)), undefined);
    assert.equal(changedPages("main", "a".repeat(40)), undefined);
    assert.equal(changedPages("a".repeat(40), ""), undefined);
});
