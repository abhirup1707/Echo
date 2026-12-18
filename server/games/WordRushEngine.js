const answers = `apple beach berry black blade blank blaze bloom board brain bread brick brush
candy chair charm chase chess child clock cloud coast coral count crane crown dance dream drink
earth eagle early flame flash float floor focus frame frost fruit ghost giant glass grape grass green
heart honey horse house juice laugh lemon light magic mango metal money mouse movie music night
ocean olive paper party peach pearl piano pilot pizza plane plant plate point power queen quiet
radio river robot round royal score shark sheep shine shirt shoes smile snake solar sound space
spark speed spice sport stage start steam stone storm story sugar sweet table tiger toast train
voice watch water whale wheel white world write zebra`.toUpperCase().split(/\s+/);

module.exports = function createWordRush({dictionary, randomInt, randomUUID, getSession, notify}) {
    const games = new Map();
    const active = code => games.get(code)?.players;

    function mark(answer, word) {
        const remaining = [...answer];
        const result = [...word].map((letter, i) => {
            if (letter !== answer[i]) return "miss";
            remaining[i] = null;
            return "hit";
        });
        return result.map((state, i) => {
            if (state === "hit") return state;
            const index = remaining.indexOf(word[i]);
            if (index < 0) return "miss";
            remaining[index] = null;
            return "near";
        });
    }

    function publish(io, game) {
        const now = Date.now();
        const players = [...game.players.values()];
        if (game.phase === "playing" && (now >= game.end || players.every(p => p.score || p.guesses.length === 6))) {
            game.phase = "finished";
            clearTimeout(game.timer);
        }
        const shared = {
            phase: game.phase, round: game.round, seconds: game.seconds,
            remaining: Math.max(0, game.end - now),
            answer: game.phase === "finished" ? game.answer : undefined,
            leader: players[0]?.id,
            players: players.map(({id, name, score, guesses}) =>
                ({id, name, score, attempts: guesses.length})).sort((a,b) => b.score - a.score)
        };
        const spectators = [...(game.spectators?.values() || [])];
        shared.spectators = spectators;
        for (const s of spectators) {
            io.to(s.id).emit("rush:state", {...shared, watching:true, score:0, guesses:[],
                boards:players.map(p => ({id:p.id, rows:p.guesses.map(g => g.marks)}))});
        }
        if (game.reported !== game.phase) {
            game.reported = game.phase;
            activity(io,game);
        }
        for (const p of players) {
            io.to(p.id).emit("rush:state", {...shared, guesses: p.guesses, score: p.score});
        }
    }

    function activity(io, game) {
        if (game.room) notify(io, game.room);
    }

    function leave(io, key, id, forget = false) {
        const game = games.get(key);
        if (forget) game?.history?.delete(id);
        if (!game) return;
        if (!game.players.delete(id) && !game.spectators?.delete(id)) return;
        if (!game.players.size) {
            clearTimeout(game.timer);
            for (const s of game.spectators?.values() || []) io.to(s.id).emit("rush:error", "The players have left.");
            games.delete(key);
        } else publish(io, game);
        activity(io, game);
    }

    function register(io, socket) {
        let key;
        const exit = () => leave(io, key, socket.id);
        const error = message => socket.emit("rush:error", message);
        socket.on("rush:leave", exit);
        socket.on("disconnect", exit);
        socket.on("rush:join", (room, watchOnly = false) => {
            if (room && typeof room !== "string") return;
            const member = room && getSession(room)?.members?.find(m => m.id === socket.id);
            if (room && !member) return error("Join the room first.");
            const next = room || "solo:" + socket.id;
            if (key !== next) exit();
            key = next;
            if (watchOnly && !games.get(key)?.players.size) return error("Match ended.");
            if (!games.has(key)) games.set(key, {room, players: new Map(), phase: "ready", seconds: 90, end: 0});
            const game = games.get(key);
            if (watchOnly && member && !game.players.has(socket.id)) {
                game.spectators ??= new Map();
                game.spectators.set(socket.id,{id:socket.id,username:member.username});
                activity(io,game);
                return publish(io,game);
            }
            game.spectators?.delete(socket.id);
            if (!game.players.has(socket.id)) {
                if (game.players.size >= 20) return error("This race is full.");
                const name = member?.username || "You";
                const player = game.history?.get(socket.id) || {name, score: 0, guesses: []};
                player.id = socket.id;
                game.players.set(socket.id, player);
                game.history?.set(socket.id, player);
                activity(io, game);
            }
            publish(io, game);
        });
        socket.on("rush:start", seconds => {
            const game = games.get(key);
            if (!game || game.players.keys().next().value !== socket.id ||
                game.phase === "playing" || ![60,90,120].includes(seconds)) return;
            const pool = answers.filter(word => word !== game.answer);
            game.answer = pool[randomInt(pool.length)];
            game.round = randomUUID();
            game.phase = "playing";
            game.seconds = seconds;
            game.end = Date.now() + seconds * 1000;
            game.history = new Map();
            for (const p of game.players.values()) {
                p.guesses = [];
                p.score = 0;
                game.history.set(p.id, p);
            }
            game.timer = setTimeout(() => publish(io, game), seconds * 1000);
            publish(io, game);
        });
        socket.on("rush:guess", (round, word) => {
            const game = games.get(key);
            const p = game?.players.get(socket.id);
            if (!p || game.round !== round || game.phase !== "playing" || p.score || p.guesses.length >= 6) return;
            const left = game.end - Date.now();
            if (left <= 0) return publish(io, game);
            if (!dictionary.has(word)) return error("Try a five-letter English word.");
            if (p.guesses.some(g => g.word === word)) return error("Already tried that word.");
            p.guesses.push({word, marks: mark(game.answer, word)});
            if (word === game.answer) p.score = Math.ceil(1000 * Math.min(1, left / (game.seconds * 1000)));
            publish(io, game);
        });
    }

    return {register, leave, active, mark, getRoom: code => games.get(code)};
};
