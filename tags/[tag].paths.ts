import path from "node:path";

import { buildTagCatalog, writeTagCatalog } from "../.vitepress/utilities/tag-catalog.ts";

export default {
    async paths() {
        const projectRoot = path.resolve(import.meta.dirname, "..");
        // VitePress resolves dynamic routes before bundling the theme.
        const catalog = process.env.NODE_ENV === "production"
            ? await writeTagCatalog(projectRoot)
            : await buildTagCatalog(projectRoot);

        return catalog.tags.map((tag) => ({
            params: { tag: tag.routeId },
        }));
    },
};
