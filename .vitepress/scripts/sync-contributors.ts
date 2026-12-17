import config from "../env-config.ts";
import { prepareGithubContributors } from "../plugins/GithubContributors.ts";

await prepareGithubContributors(config, process.env.CONTRIBUTORS_REVISION);
