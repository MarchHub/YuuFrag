import { execFileSync } from "node:child_process";

// NUL separators keep Unicode and spaces intact. Git puts a newline before
// the first path in each commit. The first occurrence is the latest edit.
export function parsePageHistory(log: string): Map<string, number> {
    const dates = new Map<string, number>();
    let timestamp = 0;
    for (const field of log.split("\0")) {
        if (/^:\d+$/.test(field)) {
            timestamp = Number(field.slice(1)) * 1000;
            continue;
        }
        const file = field.replace(/^\n/, "");
        if (timestamp && file && !dates.has(file)) dates.set(file, timestamp);
    }
    return dates;
}

export function getPageDates(): Map<string, number> {
    try {
        // Combined diffs include merge resolutions, not unchanged files from either parent.
        const log = execFileSync("git", [
            "log", "-c", "--no-renames", "--format=:%at", "--name-only", "-z", "--", "*.md",
        ], { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
        return parsePageHistory(log);
    } catch {
        console.warn("[page-dates] Cannot batch Git history; using VitePress dates.");
        return new Map();
    }
}
