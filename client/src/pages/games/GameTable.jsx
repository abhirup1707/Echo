import JoinStatus, { useConnectionId } from "../../components/games/JoinStatus";
import MatchResult, {Audience} from "../../components/games/MatchResult";
import { useContext, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Bot, Play, Users } from "lucide-react";
import { SessionContext } from "../../context/SessionContext";
import { ProfileContext } from "../../context/ProfileContext";
import { catalog } from "../../components/games/catalog";
import remote from "../../socket";
import local from "virtual:echo-solo";

// Keep the same board controls while routing solo moves outside room channels.
const soloControls = {
    get id() { return local.id; },
    emit(action, payload) { local.emit("solo:action", action, payload); },
    on(event, fn) { if (event === "chess-legal-moves") local.on("solo:legal", fn); },
    off(event, fn) { if (event === "chess-legal-moves") local.off("solo:legal", fn); }
};

export default function GameTable({ id, Board }) {
    const game = catalog.find(item => item.id === id);
    const { roomCode, members } = useContext(SessionContext);
    const { profile } = useContext(ProfileContext);
    const [params] = useSearchParams();
    const solo = game.bot && params.has("solo");
    const spectate = !solo && params.has("spectate");
    const socket = solo ? local : remote;
    const connectionId = useConnectionId();
    const joined = solo || Boolean(connectionId && members.some(m => m.id === connectionId));
    const [attempt, retry] = useState(0);
    const code = solo ? "Solo" : roomCode;
    const [state, setState] = useState(null);
    const [error, setError] = useState("");
    const navigate = useNavigate();
    const path = "/games/" + game.slug;
    const username = profile?.username || "Player";

    useEffect(() => {
        setState(null);
        setError("");
        if (!code || !joined) return;
        function join() {
            if (solo) socket.emit("solo:start", id);
            else {
                if (!spectate) sessionStorage.setItem("echo_active_game", path);
                socket.emit(id+"-join", {roomCode:code, username, spectate});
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
        socket.on("disconnect",disconnected);
        if (socket.connected) join();
        return () => {
            socket.off(channel,receive);
            socket.off("disconnect",disconnected);
            errors.forEach(event => socket.off(event,fail));
            if (spectate && socket.connected) socket.emit(id+"-leave",{roomCode:code});
            if (solo && socket.connected) socket.emit("solo:leave");
        };
    }, [id,code,path,solo,username,spectate,joined,socket,attempt]);

    function retryJoin() {
        if (!joined) socket.emit("join-session", {roomCode: code, username, avatar: profile?.avatar || ""});
        retry(n => n + 1);
    }

    function leave(to = "/games") {
        if (spectate) return navigate("/room");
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
            <Audience viewers={state.spectators}/>
            {state.status === "finished" && (id === "sl" || id === "ttt") &&
                <MatchResult title={game.title} winner={id === "sl" ? state.winner?.username : players.find(p => p.symbol === state.winner)?.username}/>}
            <Board {...props} roomCode={code} onLeave={() => leave()}/>
        </div>;
    }
    if (spectate) return <section className="arc-lobby"><div className="arc-panel">
        <h1>{game.title}</h1>{!state && !error ? <JoinStatus retry={retryJoin} label="Joining audience…"/> : <p>{error || "Waiting for the next match"}</p>}
        <Link to="/room" className="arc-primary">Back to room</Link></div></section>;
    return <section className="arc-lobby">
        <button className="arc-back" onClick={() => leave()}><ArrowLeft size={16}/> Mini Games</button>
        <div className="arc-panel">
            <small>{solo ? "Solo" : code ? "Room " + code : "Room match"}</small>
            <h1>{game.title}</h1>
            {code && !state && !error ? <JoinStatus retry={retryJoin}/> :
            <p>{error || (!code ? "Join or create a room to play with friends." :
                id === "chess" ? "White moves first." : game.hint)}</p>}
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
