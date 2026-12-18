import { fileURLToPath } from "node:url";

// Bundle just the browser-safe CommonJS rules, without server dependencies.
// Both clients build independently of the server's node_modules.
export function soloPlugin(rolldown, dictionary) {
    const id = "virtual:echo-solo";
    return {
        name: "echo-solo",
        resolveId(source) { if (source === id) return "\0" + id; },
        async load(source) {
            if (source !== "\0" + id) return;
            const bundle = await rolldown({input: fileURLToPath(new URL("./solo.js", import.meta.url))});
            try {
                const {output: [chunk]} = await bundle.generate({format: "es"});
                for (const file of chunk.moduleIds) if (!file.startsWith("\0")) this.addWatchFile(file);
                const words = dictionary.filter(word => /^[a-z]{5}$/.test(word)).join(" ").toUpperCase();
                return chunk.code + "\nexport default createSolo(" + JSON.stringify(words) + ");";
            } finally {
                await bundle.close();
            }
        }
    };
}
