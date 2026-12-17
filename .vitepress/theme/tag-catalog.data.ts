import path from "node:path";
import { defineLoader } from "vitepress";
import { buildTagCatalog, readTagCatalog, type TagCatalog } from "../utilities/tag-catalog.ts";

const projectRoot = path.resolve(import.meta.dirname, "../..");

declare const data: TagCatalog;
export { data };

export default defineLoader({
    watch: ["posts/**/*.md"],
    load() {
        // Only builds have a fixed snapshot. Dev must pick up Markdown edits.
        return process.env.NODE_ENV === "production"
            ? readTagCatalog(projectRoot)
            : buildTagCatalog(projectRoot);
    },
});
