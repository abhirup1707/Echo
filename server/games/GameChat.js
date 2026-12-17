const { randomUUID } = require("node:crypto");
const { getSession } = require("../rooms/SessionManager");
const rush = require("./WordRush");

const tables = new Map([
    ["chess", require("./chess/ChessManager").getRoom],
    ["ludo", require("./ludo/LudoManager").getRoom],
    ["uno", require("./uno/UnoManager").getRoom],
    ["ttt", require("./tictactoe/TicTacToeManager").getRoom],
    ["sl", require("./snakeandladder/SLManager").getRoom],
    ["scribble", require("./scribble/ScribbleManager").getScribbleRoom]
]);

function participantIds(game, code) {
    if (game === "wordrush") return new Set(rush.active(code)?.keys());
    const table = tables.get(game)?.(code);
    if (!table?.players) return new Set();
    return new Set([...table.players, ...(table.spectators || [])].map(p => p.id));
}

module.exports = function registerGameChat(io, socket) {
    let recent = [];
    socket.on("game-chat:send", (payload, ack) => {
        if (typeof ack !== "function") return;
        const { roomCode, game, text } = payload || {};
        if (typeof text !== "string" || !text.trim() || text.length > 400) {
            return ack("Enter a message of up to 400 characters.");
        }
        const members = typeof roomCode === "string" && getSession(roomCode)?.members;
        const sender = members && members.find(m => m.id === socket.id);
        if (!sender) return ack("Join the room to chat.");
        const participants = participantIds(game, roomCode);
        if (!participants.has(socket.id)) return ack("Join this game to chat.");

        const now = Date.now();
        recent = recent.filter(t => now - t < 5000);
        if (recent.length >= 8) return ack("Wait a moment before sending again.");
        recent.push(now);

        // Recheck both memberships on every send, including after a kick or game exit.
        const message = { id:randomUUID(), roomCode, game, from:socket.id,
            name:sender.username, text:text.trim(), at:now };
        for (const member of members) {
            if (participants.has(member.id)) io.to(member.id).emit("game-chat:message", message);
        }
        ack(null);
    });
};
