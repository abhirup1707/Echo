import registerSolo from "../server/games/Solo.js";
import createWordRush from "../server/games/WordRushEngine.js";

// Each page owns a private game. Use the same event contract as multiplayer,
// but never send a move, answer or bot timer over the network.
export function createSolo(words) {
    const handlers = new Map();
    const channel = {
        id: "local",
        connected: true,
        on(event, fn) {
            if (!handlers.has(event)) handlers.set(event, new Set());
            handlers.get(event).add(fn);
        },
        off(event, fn) { handlers.get(event)?.delete(fn); },
        emit(event, ...args) {
            // Managers mutate their state. Give React a snapshot for each turn.
            for (const fn of handlers.get(event) || []) fn(...structuredClone(args));
        }
    };
    let round = 0;
    const rush = createWordRush({
        dictionary: new Set(words.split(" ")),
        randomInt: n => Math.floor(Math.random() * n),
        randomUUID: () => String(++round)
    });
    registerSolo(channel);
    rush.register({to: () => channel}, channel);
    return channel;
}
