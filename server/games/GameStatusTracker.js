const { boards } = require("./RoomGames");
const rush = require("./WordRush");
const { getScribbleRoom } = require("./scribble/ScribbleManager");
const { getSession, getPublicMembers } = require("../rooms/SessionManager");

function getMinigamesStatus(roomCode) {
    const matches = [];
    const counts = {};
    for (const id of [...Object.keys(boards), "wordrush", "scribble"]) {
        const room = id === "wordrush" ? rush.getRoom(roomCode) :
            id === "scribble" ? getScribbleRoom(roomCode) : boards[id][0].getRoom(roomCode);
        const players = room ? Array.from(room.players.values(), p => p.id) : [];
        const spectators = room?.spectators ? Array.from(room.spectators.values(), p => p.id) : [];
        counts[id === "sl" ? "snakeandladder" : id === "ttt" ? "tictactoe" : id] = players.length;
        if (players.length) matches.push({id, players, spectators,
            live:room.status === "playing" || room.phase === "playing" || !!room.started});
    }
    return { roomCode, counts, matches };
}

function getMemberActiveGame(code, id, matches = getMinigamesStatus(code).matches) {
    const game = matches.find(m => m.players.includes(id))?.id;
    return game === "sl" ? "snakeandladder" : game === "ttt" ? "tictactoe" : game || null;
}

function getPublicMembersWithGames(session) {
    if (!session?.members) return [];
    const {matches} = getMinigamesStatus(session.code);
    return getPublicMembers(session).map(m => ({
        ...m, currentGame:getMemberActiveGame(session.code,m.id,matches)
    }));
}

// Avoid resending the entire membership list for every dice roll or drawing update.
const last = new WeakMap();
function notifyGameActivity(io, code) {
    if (!io || !code) return;
    const status = getMinigamesStatus(code);
    const session = getSession(code);
    if (session) {
        const signature = JSON.stringify(status.matches);
        if (last.get(session) === signature) return;
        last.set(session, signature);
        io.to(code).emit("members-updated",getPublicMembersWithGames(session));
    }
    io.to(code).emit("minigames-status",status);
    io.to(code+"-minigames-status").emit("minigames-status",status);
}
module.exports = {getMemberActiveGame,getMinigamesStatus,getPublicMembersWithGames,notifyGameActivity};
