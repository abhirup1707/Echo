const uno = require("./uno/UnoManager");
const chess = require("./chess/ChessManager");
const ludo = require("./ludo/LudoManager");
const sl = require("./snakeandladder/SLManager");
const ttt = require("./tictactoe/TicTacToeManager");

const games = {
    uno: [uno, uno.getPublicUnoRoom],
    chess: [chess, chess.getPublicChessRoom],
    ludo: [ludo, ludo.getPublicLudoRoom],
    sl: [sl, sl.getPublicRoom],
    ttt: [ttt, ttt.getPublicRoom]
};

function pickBest(options, score) {
    let best = -Infinity, choice;
    for (const option of options) {
        const value = score(option) + Math.random() * 0.05;
        if (value > best) {
            best = value;
            choice = option;
        }
    }
    return choice;
}

const colors = ["red","blue","green","yellow"];

function unoTurn(room) {
    const cpu = room.players[1];
    const opponentSize = room.players[0].hand.length;
    const options = cpu.hand.filter(card => uno.isValidMove(card, room.discardPile.at(-1), room.activeColor));
    if (!options.length) return uno.playerDrawCard(room, cpu.id);

    const count = color => cpu.hand.filter(c => c.color === color).length;
    const card = pickBest(options, c => {
        if (c.type === "swap") return cpu.hand.length > opponentSize + 1 ? 15 : -10;
        if (c.type === "wild4") return opponentSize <= 2 ? 14 : 1;
        if (c.type === "wild") return 0;
        return count(c.color) + (c.type === "number" ? 1 : 6);
    });
    const color = card.color === "wild" ? pickBest(colors, count) : null;
    uno.playCard(room, cpu.id, card.id, color);
    if (room.status === "playing" && cpu.hand.length === 1) {
        cpu.hasCalledUno = true;
        room.lastAction += " · Computer called UNO!";
    }
}

function chessTurn(room) {
    const values = {p:1, n:3, b:3.2, r:5, q:9, k:100};
    const options = chess.getAllLegalMoves(room, "b").flatMap(({from,moves}) =>
        moves.map(to => ({from,to})));
    const choice = pickBest(options, ({from,to}) => {
        const next = structuredClone(room);
        chess.makeChessMove(next, "cpu", from, to);
        if (next.status === "checkmate") return 1000;
        if (next.status === "stalemate") return 0;
        const move = next.moveHistory.at(-1);
        let risk = 0;
        for (const {moves} of chess.getAllLegalMoves(next, "w")) {
            for (const square of moves) risk = Math.max(risk, values[next.board[square]?.type] || 0);
        }
        const center = 7 - Math.abs(to % 8 - 3.5) - Math.abs(Math.floor(to / 8) - 3.5);
        return (values[move.captured] || 0) - risk + center * .06 +
            (move.promotion ? 8 : 0) + (next.inCheck ? .25 : 0);
    });
    if (choice) chess.makeChessMove(room, "cpu", choice.from, choice.to);
}

function ticTurn(room, index) {
    if (!Number.isInteger(index) || room.board[index] !== null) return false;
    room.board[index] = room.currentTurn;
    const result = ttt.checkWinner(room.board);
    if (result) {
        room.status = "finished";
        room.winner = result.winner;
        room.winLine = result.line;
        if (result.winner !== "draw") room.scores[result.winner]++;
    } else room.currentTurn = room.currentTurn === "X" ? "O" : "X";
    return true;
}

function ticChoice(board) {
    const free = board.flatMap((cell,i) => cell ? [] : [i]);
    return pickBest(free, i => {
        for (const mark of ["O","X"]) {
            const next = board.slice();
            next[i] = mark;
            if (ttt.checkWinner(next)?.winner === mark) return mark === "O" ? 10 : 5;
        }
        return i === 4 ? 2 : i % 2 === 0 ? 1 : 0;
    });
}

function snakeTurn(room) {
    const player = room.players[room.currentTurn];
    const value = sl.rollDice();
    const from = player.position;
    const overshoot = from + value > 100;
    const to = overshoot ? from : from + value;
    const effect = overshoot ? null : sl.getEffect(room, to);
    player.position = effect?.to ?? to;
    room.lastMove = {playerId: player.id, from, to, final: player.position, effect};
    room.dice = {value, overshoot, id: (room.dice?.id || 0) + 1};
    if (player.position === 100) {
        room.status = "finished";
        room.winner = player;
    } else room.currentTurn = 1 - room.currentTurn;
}

function ludoChoice(room, moves) {
    return pickBest(moves, token => {
        const next = structuredClone(room);
        ludo.moveToken(next, "cpu", token);
        const step = next.players[1].tokens[token].step;
        const capture = next.players[0].tokens.some((t,i) => t.step < room.players[0].tokens[i].step);
        return (capture ? 100 : 0) + (step === 56 ? 80 : step === 0 ? 65 : step);
    });
}

module.exports = function registerSolo(socket) {
    let kind, room, timer;
    function close() {
        clearTimeout(timer);
        timer = null;
        room = null;
    }
    function send() {
        socket.emit("solo:state", kind, games[kind][1](room, socket.id));
    }
    function later(ms, fn) {
        timer = setTimeout(() => {
            timer = null;
            fn();
        }, ms);
    }
    function start(game) {
        if (typeof game !== "string" || !Object.hasOwn(games, game)) return;
        if (game === "uno" && kind === game && room?.status === "finished") {
            uno.startUnoGame(room);
            return afterUno(1350);
        }
        const scores = kind === game && room?.scores;
        close();
        kind = game;
        room = games[kind][0].newGame("Solo");
        room.players = [{id:socket.id, username:"You"}, {id:"cpu", username:"Computer"}];
        room.status = "playing";
        room.players.forEach((player,i) => {
            if (kind === "ttt") player.symbol = i ? "O" : "X";
            if (kind === "chess") player.color = i ? "b" : "w";
            if (kind === "sl") Object.assign(player, {position:0, color:sl.PLAYER_COLORS[i]});
        });
        if (kind === "uno") {
            uno.startUnoGame(room);
            return afterUno(1350);
        }
        if (scores) room.scores = scores;
        if (kind === "ludo") ludo.startLudoGame(room);
        send();
    }
    function afterUno(delay = 1000) {
        send();
        if (room.status === "playing" && room.currentTurnIndex === 1) {
            later(delay, () => {
                unoTurn(room);
                afterUno();
            });
        }
    }
    function afterLudo() {
        send();
        if (room.status === "playing" && room.turnIndex === 1) later(620, rollLudo);
    }
    function rollLudo() {
        const result = ludo.rollDice(room, room.players[room.turnIndex].id);
        if (!result.success) return;
        send();
        if (result.autoAdvance) later(900, () => {
            ludo.advanceTurn(room);
            afterLudo();
        });
        else if (room.turnIndex === 1) later(880, () => {
            ludo.moveToken(room, "cpu", ludoChoice(room, result.legalMoves));
            afterLudo();
        });
    }

    socket.on("solo:start", start);
    socket.on("disconnect", close);
    socket.on("solo:leave", close);
    socket.on("solo:action", (action, data) => {
        if (!room || typeof action !== "string" || !action.startsWith(kind + "-") || !data) return;
        if (room.status !== "playing") {
            if (action === kind + "-play-again" || action === "ttt-restart") start(kind);
            return;
        }
        if (action === "chess-resign") {
            clearTimeout(timer);
            room.status = "resigned";
            room.winner = "b";
            return send();
        }
        if (action === "uno-call-uno") {
            if (uno.playerCallUno(room, socket.id)) send();
            return;
        }
        if (timer) return;
        if (kind === "uno") {
            if (room.currentTurnIndex !== 0) return;
            if (action === "uno-draw") uno.playerDrawCard(room, socket.id);
            else if (action === "uno-play") {
                const card = room.players[0].hand.find(c => c.id === data.cardId);
                if (!card || (card.color === "wild" && !colors.includes(data.chosenColor))) return;
                const color = card.color === "wild" ? data.chosenColor : null;
                if (!uno.playCard(room, socket.id, card.id, color).success) return;
            } else return;
            return afterUno();
        }
        if (kind === "chess") {
            const {from,to,promotion} = data;
            if (room.turn !== "w" || !Number.isInteger(from) || room.board[from]?.color !== "w") return;
            if (action === "chess-get-moves") return socket.emit("solo:legal", {from,moves:chess.getLegalMoves(room,from)});
            if (action !== "chess-move" || !Number.isInteger(to)) return;
            if (!chess.makeChessMove(room,socket.id,from,to,["q","r","n","b"].includes(promotion) ? promotion : "q").success) return;
            send();
            if (room.status === "playing") later(530, () => { chessTurn(room); send(); });
        } else if (action === "ttt-move" && room.currentTurn === "X" && ticTurn(room, data.index)) {
            send();
            if (room.status === "playing") later(430, () => { ticTurn(room, ticChoice(room.board)); send(); });
        } else if (action === "sl-roll" && room.currentTurn === 0) {
            snakeTurn(room);
            send();
            if (room.status === "playing") later(1650, () => { snakeTurn(room); send(); });
        } else if (kind === "ludo" && room.turnIndex === 0) {
            if (action === "ludo-roll") rollLudo();
            if (action === "ludo-move" && ludo.moveToken(room,socket.id,data.tokenId).success) afterLudo();
        }
    });
};
