import { defineConfig } from "vitepress";
import { aboutSidebar, postSidebar } from "./scripts/SidebarGenerator";
import { ScanCurrentDir } from "./scripts/NavGenerator";
import contributorsConfig from "./env-config";
import { loadGithubContributors } from "./plugins/GithubContributors";
import { markdown } from "./plugins/markdown";
import { createRss } from "./plugins/rss";
import {
    PageRoutePlugin,
    writeLegacyPageRedirects,
} from "./utilities/page-route-plugin";
import { createPageRouteRewriter, pageIdToPublicHref } from "./utilities/route-paths";
import { getPageDates } from "./theme/utilities/gitinfo";
import { ShareLinkManifestPlugin } from "./utilities/share-link-manifest-plugin";
import { baseUrl } from "./shared/site-config";

const rss = createRss();
const contributorIndex = await loadGithubContributors(contributorsConfig);

const base = "/";
const dates = process.env.NODE_ENV === "production" ? getPageDates() : new Map<string, number>();
const lastmod = new Map<string, number>();

export default defineConfig({
    base: base,
    rewrites: createPageRouteRewriter(),
    sitemap: {
        hostname: baseUrl + "/",
        transformItems(items) {
            for (const item of items) {
                const date = lastmod.get(item.url);
                if (date) item.lastmod = new Date(date);
            }
            return items;
        },
    },
    title: "YuuFrag",
    description: "Record learning journey",
    head: [["link", { rel: "icon", href: base + "favicon.ico" }]],
    cleanUrls: true,
    markdown,
    // Use VitePress's own lookup in dev or if the batch query failed.
    lastUpdated: !dates.size,
    transformPageData(pageData) {
        rss.collect(pageData);
        const file = pageData.filePath.replace(/\\/g, "/");
        const { lastUpdated } = pageData.frontmatter;
        if (dates.size && lastUpdated !== false) {
            const date = lastUpdated instanceof Date ? +lastUpdated : dates.get(file);
            pageData.lastUpdated = date ?? 0;
            // Dynamic routes inherit the template date, but are not source files in the sitemap.
            if (date && !pageData.params) lastmod.set(pageIdToPublicHref(file).slice(1), date);
        }
        const contributors = contributorIndex[file];
        if (contributors !== undefined) pageData.frontmatter.contributors = contributors;
    },
    async buildEnd(siteConfig) {
        await writeLegacyPageRedirects(siteConfig);
        await rss.write(siteConfig);
    },
    themeConfig: {
        search: {
            provider: "local",
        },
        lastUpdated: {
            text: "上次更新于",
            formatOptions: {},
        },
        nav: [
            { text: "主页", link: "/" },
            { text: "指南", link: "/guide/" },
            { text: "关于", link: "/about/" },
            { text: "笔记总览", link: "/map" },
            { text: "标签", link: "/tags/" },
            {
                text: "分类",
                items: ScanCurrentDir("../../posts/", "posts"),
            },
            { component: "ShareButton" },
        ],
        sidebar: {
            "/guide/": [
                {
                    text: "指南",
                    items: [
                        { text: "站点说明", link: "/guide/" },
                        { text: "提交笔记", link: "/guide/note.md" },
                        { text: "参与开发", link: "/guide/development.md" },
                        { text: "tag 系统", link: "/guide/tags.md" },
                    ],
                },
            ],
            "/posts/": postSidebar,
            "/about/": aboutSidebar,
        },
        socialLinks: [rss.socialLink, { icon: "github", link: "https://github.com/machillka" }],

        footer: {
            message: "Released under the MIT License.",
            copyright:
                'Copyright © 2025-present <a href="https://github.com/machillka">Machillka</a>',
        },
    },
    vite: {
        plugins: [
            PageRoutePlugin(),
            ShareLinkManifestPlugin({
                manifestFile: ".vitepress/generated/share-links-manifest.json",
            }),
        ],
    },
});
