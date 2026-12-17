import type { PageData, SiteConfig } from "vitepress";
import { genFeed, svgIcon, type RSSOptions } from "vitepress-plugin-rss";
import { baseUrl } from "../shared/site-config";
import { rewriteRssFile } from "../utilities/rss-assets";

const feedUrl = `${baseUrl}/feed.rss`;
const options: RSSOptions = {
    title: "Machillka's Notes",
    description: "Machillka 的学习记录与共享笔记库",
    baseUrl,
    link: baseUrl,
    url: feedUrl,
    feed: feedUrl,
    language: "zh-CN",
    copyright: "Copyright (c) 2025-present, Machillka",
    filter: post => !Number.isNaN(Date.parse(String(post.frontmatter.date))),
};

export function createRss() {
    const published = new Set<string>();
    return {
        socialLink: { icon: { svg: svgIcon }, link: feedUrl, ariaLabel: "RSS" },
        // genFeed queries Git before applying its filter. Only explicit dates
        // from the original frontmatter mark articles for publication.
        collect(page: PageData) {
            if (page.filePath.startsWith("posts/") && Object.hasOwn(page.frontmatter, "date")) {
                published.add(page.filePath);
            }
        },
        async write(config: SiteConfig) {
            const pages = config.pages.filter(page => published.has(page));
            await genFeed({ ...config, pages }, options);
            await rewriteRssFile(config, { baseUrl });
        },
    };
}
