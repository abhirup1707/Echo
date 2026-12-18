import { ProfileContext } from "../../context/ProfileContext";
import JoinStatus, { useConnectionId } from "../../components/games/JoinStatus";
import MatchResult, {Audience} from "../../components/games/MatchResult";
import { useContext, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Delete, Trophy, Zap, Timer, Play } from "lucide-react";
import { SessionContext } from "../../context/SessionContext";
import remote from "../../socket";
import local from "virtual:echo-solo";
import "./WordRush.css";

const clock = seconds => Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
const ranks = ["miss", "near", "hit"];

export default function WordRush() {
    const { roomCode: activeRoom, members } = useContext(SessionContext);
    const [params] = useSearchParams();
    const { profile } = useContext(ProfileContext);
    const solo = params.has("solo");
    const socket = solo ? local : remote;
    const roomCode = solo ? null : activeRoom;
    const [attempt, retry] = useState(0);
    const spectate = !solo && params.has("spectate");
    const [game, setGame] = useState(null);
    const [seconds, setSeconds] = useState(90);
    const [word, setWord] = useState("");
    const [error, setError] = useState("");
    const [now, setNow] = useState(0);
    const connectionId = useConnectionId();
    const id = solo ? local.id : connectionId;
    const joined = solo || Boolean(roomCode && members.some(m => m.id === id));

    useEffect(() => {
        setGame(null);
        setError("");
        setWord("");
        if (!id || !joined) return;
        let previous;
        function receive(state) {
            const time = performance.now();
            setNow(time);
            setGame({...state, deadline: time + state.remaining});
            if (state.round !== previous?.round || state.guesses.length !== previous?.guesses.length) {
                setWord("");
                setError("");
                setSeconds(state.seconds);
            }
            previous = state;
        }
        socket.on("rush:state", receive);
        socket.on("rush:error", setError);
        socket.emit("rush:join", roomCode || null, spectate);
        return () => {
            socket.off("rush:state", receive);
            socket.off("rush:error", setError);
            if (socket.connected) socket.emit("rush:leave");
        };
    }, [roomCode, id, joined, spectate, socket, attempt]);

    const playing = game?.phase === "playing";
    const finished = game?.phase === "finished";
    const left = playing ? Math.max(0, game.deadline - now) : 0;
    const canGuess = !spectate && left > 0 && !game.score && game.guesses.length < 6;
    useEffect(() => {
        if (!playing) return;
        const timer = setInterval(() => setNow(performance.now()), 100);
        return () => clearInterval(timer);
    }, [playing]);

    function press(key) {
        if (!canGuess) return;
        setError("");
        if (key === "Enter") {
            if (word.length !== 5) return setError("Enter all five letters.");
            socket.emit("rush:guess", game.round, word);
        } else if (key === "Backspace") setWord(value => value.slice(0,-1));
        else if (/^[a-z]$/i.test(key)) setWord(value => (value + key.toUpperCase()).slice(0,5));
    }

    useEffect(() => {
        function keydown(event) {
            if (event.ctrlKey || event.altKey || event.metaKey || event.target.closest("input,textarea,[contenteditable=true]")) return;
            if (event.key === "Enter" && event.target.closest("a")) return;
            if (event.key === "Enter" || event.key === "Backspace") event.preventDefault();
            press(event.key);
        }
        if (canGuess) window.addEventListener("keydown", keydown);
        return () => window.removeEventListener("keydown", keydown);
    });

    const keys = {};
    for (const guess of game?.guesses || []) {
        guess.marks.forEach((mark,i) => {
            const letter = guess.word[i];
            if (ranks.indexOf(mark) > ranks.indexOf(keys[letter])) keys[letter] = mark;
        });
    }

    return <div className="rush">
        <Link to={spectate ? "/room" : "/games"}><ArrowLeft size={16}/> {spectate ? "Room" : "Mini Games"}</Link>
        <Audience viewers={game?.spectators}/>
        {finished && game.players[0]?.score > 0 && <MatchResult title="Word Rush"
            winner={game.players.filter(p=>p.score===game.players[0].score).map(p=>p.name).join(" & ")}
            detail={game.players[0].score+" points"}/>}
        {!solo && !roomCode ? <Link to="/room">Open a room to race friends</Link> :
        !game ? error ? <p role="alert">{error}</p> : <JoinStatus retry={() => {
            if (!joined) socket.emit("join-session", {roomCode, username: profile.username, avatar: profile.avatar || ""});
            retry(n => n + 1);
        }}/> :
        <div className="rush-layout">
            <section className="rush-stage">
                <header><h1><Zap fill="currentColor"/> Word Rush</h1>
                    <strong className={playing && left <= 10000 ? "urgent" : ""}>
                        <Timer size={18}/>{playing ? clock(Math.ceil(left/1000)) : clock(finished ? game.seconds : seconds)}
                    </strong>
                </header>
                {playing && <div className="rush-track"><div style={{width: left / (game.seconds * 10) + "%"}}/></div>}
                {game.watching ? <>
                    <p role="status">{error || (finished ? "The word was "+game.answer : "Spectating · Live attempts")}</p>
                    <div className="rush-observe">{game.boards.map(board => <div key={board.id}>
                        <strong>{game.players.find(p=>p.id===board.id)?.name}</strong>
                        {board.rows.map((row,i)=><div className="rush-row" key={i}>{row.map((mark,j)=><b className={mark} key={j}/>)}</div>)}
                    </div>)}</div>
                </> : !playing ? <div className={finished ? "rush-lobby recap" : "rush-lobby"}>
                    <div className="rush-row">{[...(finished ? game.answer : "QUICK")].map((letter,i) =>
                        <b key={i} className={finished ? (game.score ? "hit" : "") : ["hit","near","","","hit"][i]}>{letter}</b>)}</div>
                    <h2>{finished ? (game.score ? "+" + game.score + " points" : "Round over") : "Beat the clock"}</h2>
                    <p>{finished ? "The word was " + game.answer + "." : "Find the five-letter word in six tries."}<br/>
                    {finished ? "You used " + game.guesses.length + " of 6 tries." : "Solve faster to earn up to 1,000 points."}</p>
                    {finished && game.guesses.length > 0 && <div className="rush-recap" aria-label="Your guesses">
                        {game.guesses.map(g => <div key={g.word} className="rush-row">
                            {[...g.word].map((letter,i) => <b key={i} className={g.marks[i]}>{letter}</b>)}
                        </div>)}
                    </div>}
                    {game.leader === id ? <>
                        <div className="rush-options" role="group" aria-label="Round length">
                            {[60,90,120].map(n => <button key={n} aria-pressed={seconds === n} onClick={() => setSeconds(n)}>{clock(n)}</button>)}
                        </div>
                        <button className="rush-start" onClick={() => socket.emit("rush:start",seconds)}><Play size={17} fill="currentColor"/>{finished ? "Play again" : "Start"}</button>
                    </> : <p>Waiting for {game.players.find(p => p.id === game.leader)?.name} to start.</p>}
                </div> : <>
                    <div className="rush-board">
                        {Array.from({length:6},(_,i) => {
                            const guess = game.guesses[i];
                            const current = canGuess && i === game.guesses.length;
                            return <div key={i} className={"rush-row" + (current ? " current" : "")}>
                                {Array.from({length:5},(_,j) => <b key={j} style={{"--letter":j}} className={guess?.marks[j]} aria-label={guess && guess.word[j]+" "+guess.marks[j]}>
                                    {guess?.word[j] || (current && word[j])}</b>)}
                            </div>;
                        })}
                    </div>
                    <div className="rush-message" role="status">{game.score ? "+"+game.score+" points · Waiting for friends" :
                        !canGuess ? "Waiting for results…" : error || "Guess " + (game.guesses.length+1) + " of 6"}</div>
                    {canGuess && <div className="rush-keys">
                        {["QWERTYUIOP","ASDFGHJKL","↵ZXCVBNM⌫"].map(row => <div key={row}>{[...row].map(letter => {
                            const key = letter === "↵" ? "Enter" : letter === "⌫" ? "Backspace" : letter;
                            return <button key={key} aria-label={key} className={keys[key] || (key.length > 1 ? "wide" : "")}
                                onClick={() => press(key)}>{key === "Backspace" ? <Delete size={18}/> : key}</button>;
                        })}</div>)}
                    </div>}
                </>}
            </section>
            <aside>
                <h3><Trophy size={18}/> {roomCode ? "Leaderboard" : "Solo challenge"}</h3>
                {game.players.map(p => <div className="rush-player" key={p.id}>
                    <span>{p.name}{roomCode && p.id === id && " (you)"}</span>
                    <strong>{p.score || finished ? p.score+" pts" : playing ? p.attempts+"/6" : "Ready"}</strong>
                </div>)}
                <h3>Letter clues</h3>
                <div className="rush-hints"><b className="hit">A</b> Right spot
                    <b className="near">B</b> Wrong spot
                    <b className="miss">C</b> No match left</div>
                <p>Points drop from 1,000 to zero as time runs out. Only a correct word scores.</p>
                {!roomCode && <p>Join a room to race friends on the same word.</p>}
            </aside>
        </div>}
        {canGuess && <div className="rush-value"><Zap size={14}/> {Math.ceil(1000 * left / (game.seconds*1000))} pts</div>}
    </div>;
}
