import assert from "node:assert/strict";
import test from "node:test";
import { createMarkdownRenderer } from "vitepress";
import { markdown } from "../../.vitepress/plugins/markdown.ts";

test("renders Chinese wiki links and aliases once, without rewriting code", async () => {
    const md = await createMarkdownRenderer(process.cwd(), markdown);
    const html = md.render("[[欧拉公式]] [[欧拉公式|别名]] `[[欧拉公式]]`", {
        path: "index.md",
        relativePath: "index.md",
    });
    assert.equal(html.match(/<a /g)?.length, 2);
    assert.match(html, /href="\/posts\/数学\/欧拉公式\.html">欧拉公式<\/a>/);
    assert.match(html, /href="\/posts\/数学\/欧拉公式\.html">别名<\/a>/);
    assert.match(html, /<code>\[\[欧拉公式\]\]<\/code>/);
});
