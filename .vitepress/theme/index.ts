import { Fragment, h, onMounted, onUnmounted, watch } from "vue";
import { useRoute, type Theme } from "vitepress";
import DefaultTheme from "vitepress/theme";
import mediumZoom from "medium-zoom";
import ArticleMetadata from "./components/ArticleMetadata.vue";
import "./style.css";
import "./styles/index.css";
import "./styles/vars.css";
import Contributors from "./components/Contributors.vue";
import AboutTeam from "./components/AboutTeam.vue";
import TagList from "./components/TagList.vue";
import CategoryCards from "./components/CategoryCards.vue";
import RecentPosts from "./components/RecentPosts.vue";
import ShareButton from "./components/ShareButton.vue";

export default {
    extends: DefaultTheme,
    Layout: () => {
        return h(DefaultTheme.Layout, null, {
            "home-features-after": () =>
                h(Fragment, null, [h(CategoryCards), h(RecentPosts)]),
            "doc-footer-before": () =>
                h(Fragment, null, [h(TagList), h(Contributors)]),
        });
    },
    setup() {
        const route = useRoute();
        let zoom: ReturnType<typeof mediumZoom> | undefined;
        onMounted(() => {
            zoom = mediumZoom(".main img", { background: "var(--vp-c-bg)" });
        });
        watch(
            () => route.path,
            () => zoom?.detach().attach(".main img"),
            { flush: "post" },
        );
        onUnmounted(() => zoom?.detach());
    },
    enhanceApp({ app }) {
        app.component("ArticleMetadata", ArticleMetadata);
        app.component("Contributors", Contributors);
        app.component("AboutTeam", AboutTeam);
        app.component("ShareButton", ShareButton);
    },
} satisfies Theme;
