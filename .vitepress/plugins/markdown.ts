import type { MarkdownOptions } from "vitepress";
import taskCheckbox from "markdown-it-task-checkbox";
import mark from "markdown-it-mark";
import footnote from "markdown-it-footnote";
import { BiDirectionalLinks } from "@nolebase/markdown-it-bi-directional-links";

export const markdown: MarkdownOptions = {
    math: true,
    config(md) {
        md.use(taskCheckbox).use(mark).use(footnote).use(BiDirectionalLinks());
    },
    theme: {
        light: "material-theme-lighter",
        dark: "material-theme-palenight",
    },
};
