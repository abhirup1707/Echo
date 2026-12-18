const { randomInt, randomUUID } = require("node:crypto");
const { getSession } = require("../rooms/SessionManager");
const createWordRush = require("./WordRushEngine");

module.exports = createWordRush({
    randomInt, randomUUID, getSession,
    dictionary: new Set(require("an-array-of-english-words")
        .filter(word => /^[a-z]{5}$/.test(word)).map(word => word.toUpperCase())),
    notify: (io, code) => require("./GameStatusTracker").notifyGameActivity(io, code)
});
