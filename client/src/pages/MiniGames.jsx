import { catalog } from "../components/games/catalog";
import "./games/Arcade.css";
import "./MiniGames.css";
import { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import GameCard from "../components/games/GameCard";
import socket from "../socket";
import { SessionContext } from "../context/SessionContext";

export default function MiniGames() {
    const [mode, setMode] = useState("All");
    const navigate = useNavigate();
    const { roomCode } = useContext(SessionContext);
    const [matches, setMatches] = useState([]);
    const [counts, setCounts] = useState({
        wordrush: 0, scribble: 0,
        uno: 0,
        tictactoe: 0,
        ludo: 0,
        chess: 0,
        snakeandladder: 0
    });

    // Auto-resume active minigame if user navigates back to /games without leaving
    useEffect(() => {
        const activeGame = sessionStorage.getItem("echo_active_game");
        if (roomCode && socket.connected && activeGame && activeGame !== "/games") {
            navigate(activeGame, { replace: true });
        }
    }, [navigate]);

    useEffect(() => {
        setMatches([]);
        if (!roomCode) {
            setCounts({
                wordrush: 0, scribble: 0,
                uno: 0,
                tictactoe: 0,
                ludo: 0,
                chess: 0,
                snakeandladder: 0
            });
            return undefined;
        }

        function handleMinigamesStatus(data) {
            if (data?.roomCode && data.roomCode !== roomCode) return;
            setMatches(data?.matches || []);
            if (data?.counts) {
                setCounts(prev => ({ ...prev, ...data.counts }));
            }
        }

        function handleScribbleStatus(status) {
            if (status.roomCode !== roomCode) return;
            setCounts(prev => ({ ...prev, scribble: status.playerCount || 0 }));
        }

        socket.on("minigames-status", handleMinigamesStatus);
        socket.on("scribble-status", handleScribbleStatus);

        socket.emit("get-minigames-status", { roomCode });
        socket.emit("scribble-watch-status", { roomCode });

        return () => {
            socket.emit("scribble-unwatch-status", { roomCode });
            socket.off("minigames-status", handleMinigamesStatus);
            socket.off("scribble-status", handleScribbleStatus);
        };
    }, [roomCode]);

    const visible = catalog.filter(game => mode !== "Solo" || game.bot || game.id === "wordrush");
    return <main className="arc-library">
        <div className="arc-top">
            <div><small>{roomCode ? "Room " + roomCode : "Echo arcade"}</small><h1>Mini Games</h1></div>
            <div className="arc-tabs" role="group" aria-label="Play mode">
                {["All", "Solo", "Friends"].map(label =>
                    <button key={label} aria-pressed={mode === label} onClick={()=>setMode(label)}>{label}</button>)}
            </div>
        </div>
        <div className={"arc-grid " + mode.toLowerCase()}>
            {visible.map(game => <GameCard key={game.slug} game={game} mode={mode}
                watch={matches.some(m => m.id === game.id && m.live && !m.players.includes(socket.id))}
                players={counts[game.slug] || counts[game.id]} roomCode={roomCode}/>)}
        </div>
    </main>;
}
