import {useContext, useEffect, useState} from "react";
import {Link} from "react-router-dom";
import {Clapperboard, Eye, Gamepad2, Radio} from "lucide-react";
import {SessionContext} from "../../context/SessionContext";
import socket from "../../socket";
import {catalog} from "./catalog";

export function useMatches(roomCode) {
    const [matches, setMatches] = useState([]);
    useEffect(() => {
        setMatches([]);
        if (!roomCode) return;
        const update = state => {
            if (state.roomCode === roomCode) setMatches(state.matches || []);
        };
        socket.on("minigames-status",update);
        socket.emit("get-minigames-status",{roomCode});
        return () => socket.off("minigames-status",update);
    },[roomCode]);
    return matches;
}

export default function RoomActivity({matches}) {
    const {members,cinemaState:hall} = useContext(SessionContext);
    const names = ids => ids.map(id => members.find(m => m.id === id)?.username).filter(Boolean).join(", ");
    const audience = hall.participants || [];
    return <section className="room-card live-list">
        <h2><Radio size={17}/> Room activity</h2>
        {!matches.length && !audience.length && <p>Start a game or open Movie Hall to bring friends together.</p>}
        {audience.length > 0 && <article>
            <strong><Clapperboard size={16}/> Movie Hall</strong>
            <b>{hall.currentMovie?.title || hall.currentVideo?.title || "Choosing a movie"}</b>
            {audience.map(p => <p key={p.socketId}>{p.username} · {p.enteredHall ? "Watching" : p.hasTicket ? "Ready" : "Choosing"} {p.seatId}</p>)}
            <Link to="/movie-hall">Open Movie Hall</Link>
        </article>}
        {matches.map(match => {
            const game = catalog.find(g => g.id === match.id);
            if (!game) return null;
            const playing = match.players.includes(socket.id);
            const watch = !playing && (match.live || match.spectators.includes(socket.id));
            return <article key={match.id}>
                <strong><Gamepad2 size={17}/>{game.title}<small>{match.live ? "Live" : "Lobby"}</small></strong>
                <p>{match.live ? "Playing" : "Players"} · {names(match.players)}</p>
                {!!match.spectators.length && <p>Watching · {names(match.spectators)}</p>}
                <Link to={"/games/"+game.slug+(watch ? "?spectate" : "")}>
                    {watch && <Eye size={16}/>}{watch ? "Spectate" : playing ? "Return to game" : "Join game"}
                </Link>
            </article>;
        })}
    </section>;
}
