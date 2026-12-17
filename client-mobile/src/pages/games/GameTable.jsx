import { useContext, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Bot, Play, Users } from "lucide-react";
import { SessionContext } from "../../context/SessionContext";
import { ProfileContext } from "../../context/ProfileContext";
import { catalog } from "../../components/games/catalog";
import socket from "../../socket";

// Keep the same board controls while routing solo moves outside room channels.
const soloControls = {
    get id() { return socket.id; },
    emit(action, payload) { socket.emit("solo:action", action, payload); },
    on(event, fn) { if (event === "chess-legal-moves") socket.on("solo:legal", fn); },
    off(event, fn) { if (event === "chess-legal-moves") socket.off("solo:legal", fn); }
};

export default function GameTable({ id, Board }) {
    const game = catalog.find(item => item.id === id);
    const { roomCode } = useContext(SessionContext);
    const { profile } = useContext(ProfileContext);
    const [params] = useSearchParams();
    const solo = game.bot && params.has("solo");
    const code = solo ? "Solo" : roomCode;
    const [state, setState] = useState(null);
    const [error, setError] = useState("");
    const navigate = useNavigate();
    const path = "/games/" + game.slug;
    const username = profile?.username || "Player";

    useEffect(() => {
        setState(null);
        setError("");
        if (!code) return;
        function join() {
            if (solo) socket.emit("solo:start", id);
            else {
                sessionStorage.setItem("echo_active_game", path);
                socket.emit(id+"-join", {roomCode:code, username});
            }
        }
        function receive(first, second) {
            if (solo && first !== id) return;
            setState(solo ? second : first);
            setError("");
        }
        function fail(data) { setError(data?.message || "This match is full."); }
        function disconnected() { setState(null); }
        const channel = solo ? "solo:state" : id+"-room";
        const errors = solo ? [] : [id+"-error",id+"-full",id+"-in-progress"];
        errors.forEach(event => socket.on(event,fail));
        socket.on(channel,receive);
        socket.on("connect",join);
        socket.on("disconnect",disconnected);
        if (socket.connected) join();
        return () => {
            socket.off(channel,receive);
            socket.off("connect",join);
            socket.off("disconnect",disconnected);
            errors.forEach(event => socket.off(event,fail));
            if (solo && socket.connected) socket.emit("solo:leave");
        };
    }, [id,code,path,solo,username]);

    function leave(to = "/games") {
        if (!solo) {
            sessionStorage.removeItem("echo_active_game");
            if (code) socket.emit(id+"-leave", {roomCode:code});
        }
        navigate(to);
    }
    const players = state?.players || [];
    const host = players[0]?.id === socket.id;
    if (state && state.status !== "waiting") {
        const props = { [id+"Room"]:state, socket:solo ? soloControls : socket };
        return <div className="arc-play">
            {error && <div role="alert" onClick={() => setError("")}>{error}</div>}
            <Board {...props} roomCode={code} onLeave={() => leave()}/>
        </div>;
    }
    return <section className="arc-lobby">
        <button className="arc-back" onClick={() => leave()}><ArrowLeft size={16}/> Mini Games</button>
        <div className="arc-panel">
            <small>{solo ? "Solo" : code ? "Room " + code : "Room match"}</small>
            <h1>{game.title}</h1>
            <p>{error || (!code ? "Join or create a room to play with friends." : !state ? "Connecting…" :
                id === "chess" ? "White moves first." : game.hint)}</p>
            {state && <>
                <div className="arc-roster">
                    {players.map((p,i) => <div key={p.id}><b>{i+1}</b>{p.username}{p.id === socket.id && " (you)"}
                        <span>{p.symbol || (id === "chess" ? (i ? "Black" : "White") : i ? "Ready" : "Host")}</span></div>)}
                    {players.length < 2 && <div><Users size={18}/> Waiting for another player</div>}
                </div>
                {!!state.spectators?.length && <p>Watching · {state.spectators.map(p=>p.username).join(", ")}</p>}
                {id !== "ttt" && id !== "chess" && (host ?
                    <button className="arc-primary" disabled={players.length < 2} onClick={() => socket.emit(id+"-start", {roomCode:code})}><Play size={15}/> Start game</button>
                    : <p>Waiting for the host to start</p>)}
            </>}
            {!code && <Link className="arc-primary" to="/room"><Users size={17}/> Open rooms</Link>}
            {!solo && game.bot && players.length < 2 &&
                <button className="arc-secondary" onClick={()=>leave(path+"?solo")}><Bot size={18}/> Play computer</button>}
        </div>
    </section>;
}
