const {getSession} = require("../rooms/SessionManager");
const rush = require("./WordRush");
const scribble = require("./scribble/ScribbleManager");
const boards = {
    chess: [require("./chess/ChessManager"), "getPublicChessRoom", "resetChessGame"],
    ttt: [require("./tictactoe/TicTacToeManager"), "getPublicRoom", "resetTTTRoom"],
    uno: [require("./uno/UnoManager"), "getPublicUnoRoom", "resetUnoGame", "currentTurnIndex"],
    sl: [require("./snakeandladder/SLManager"), "getPublicRoom", "resetSLGame", "currentTurn"],
    ludo: [require("./ludo/LudoManager"), "getPublicLudoRoom", "resetLudoGame", "turnIndex"]
};

function activity(io, code) {
    require("./GameStatusTracker").notifyGameActivity(io, code);
}

function publish(io, game, room) {
    const [manager, view] = boards[game];
    if (game === "uno") {
        for (const p of room.players) io.to(p.id).emit("uno-room", manager[view](room,p.id));
        for (const s of room.spectators) io.to(s.id).emit("uno-room", {...manager[view](room),isSpectator:true});
    } else io.to(game+"-"+room.roomCode).emit(game+"-room",manager[view](room));
    activity(io, room.roomCode);
}

function leaveBoard(io, socket, game, code) {
    const [manager, , reset, indexKey] = boards[game];
    const room = manager.getRoom(code);
    if (!room) return;
    const index = room.players.findIndex(p => p.id === socket.id);
    if (index < 0 && !room.spectators.some(s => s.id === socket.id)) return;
    socket.leave(game+"-"+code);
    room.spectators = room.spectators.filter(s => s.id !== socket.id);
    if (index >= 0) {
        const current = room.players[room[indexKey]];
        const [gone] = room.players.splice(index,1);
        if (game === "uno") {
            room.deck.unshift(...(gone.hand || []));
            if (room.pendingWild?.playerId === gone.id) room.pendingWild = null;
        }
        if (game === "sl") room.lastMove = null;
        if (game === "ttt") room.scores = {X:0,O:0};
        room.lastAction = "Player left the table";
        if (room.players.length < 2 || room.winner?.id === gone.id) {
            clearTimeout(room.autoResetTimer);
            if (room.players.length === 1) {
                if (game === "chess") room.players[0].color = "w";
                if (game === "ttt") room.players[0].symbol = "X";
            }
            manager[reset](room);
        } else if (indexKey) {
            // Keep the same turn owner across index shifts. A departing owner
            // passes to their immediate successor, including reverse UNO play.
            const count = room.players.length;
            room[indexKey] = current && current !== gone ? room.players.indexOf(current)
                : (index + (room.direction === -1 ? count - 1 : 0)) % count;
            if (current === gone) {
                if (game === "ludo") Object.assign(room,{diceRolled:false,diceValue:null,sixCount:0});
                if (game === "sl") room.dice = null;
            }
        }
    }
    publish(io,game,room);
    if (!room.players.length && !room.spectators.length) {
        clearTimeout(room.autoResetTimer);
        manager.deleteRoom(code);
    }
}

function leaveAll(io, socket, code) {
    for (const game of Object.keys(boards)) leaveBoard(io,socket,game,code);
    rush.leave(io,code,socket.id,true);
    const session = getSession(code);
    if (session) {
        session.movieReadyMembers = session.movieReadyMembers.filter(id => id !== socket.id);
        io.to(code).emit("movie-ready-count",{ready:session.movieReadyMembers.length,total:session.members.length});
    }
    const drawing = scribble.getScribbleRoom(code);
    if (drawing) require("./scribble/ScribbleEvents").removePlayer(io,socket,drawing);
    socket.leave(code+"-scribble-status");
    socket.leave(code+"-minigames-status");
    activity(io,code);
}

function register(io,socket) {
    // A stale tab, removed member or spectator must never start/reset a match.
    socket.use(([event,data],next) => {
        const match = /^(chess|ttt|sl|uno|ludo|scribble)-(.+)$/.exec(event);
        if (!match || match[2].endsWith("watch-status")) return next();
        const [,game,action] = match;
        const code = data?.roomCode;
        const member = typeof code === "string" && getSession(code)?.members.find(m => m.id === socket.id);
        if (!member) return;
        const room = game === "scribble" ? scribble.getScribbleRoom(code) : boards[game][0].getRoom(code);
        if (action === "join") data.username = member.username;
        else if (action !== "leave" && !room?.players.some(p => p.id === socket.id)) return;
        next();
    });
    for (const game of Object.keys(boards)) {
        socket.on(game+"-leave", ({roomCode}) => leaveBoard(io,socket,game,roomCode));
    }
}

module.exports = {boards,leaveBoard,leaveAll,register,publish};
