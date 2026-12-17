import { Link } from "react-router-dom";
import { Bot, Users, Play, Pencil, Dices, ArrowUpRight } from "lucide-react";
import "./GameCard.css";

const art = {
    chess: <span className="arc-knight">♞</span>,
    ttt: <span className="arc-marks">×<em>○</em></span>,
    wordrush: <>{[..."RUSH"].map(ch => <b key={ch}>{ch}</b>)}</>,
    ludo: <Dices size={76} strokeWidth={1.6}/>,
    uno: <><b>7</b><b>+2</b></>,
    scribble: <><svg width="98" height="54" viewBox="0 0 98 54"><path d="M6 31Q41 -10 24 24T44 26Q60 10 53 32T80 34" stroke="currentColor" strokeWidth="7" fill="none" strokeLinecap="round"/></svg><Pencil size={43}/></>,
    sl: <svg width="112" height="90" viewBox="0 0 112 90" fill="none" stroke="currentColor" strokeLinecap="round">
        <path d="M14 74L36 10M34 81L56 17M20 58L40 65M26 42L46 49M31 26L51 33" strokeWidth="5"/>
        <path d="M53 74C116 81 99 53 79 51S61 24 91 30" strokeWidth="12" stroke="#85ebc2"/>
        <ellipse cx="92" cy="30" rx="12" ry="9" fill="#85ebc2" stroke="none"/><circle cx="96" cy="28" r="2" fill="#191228" stroke="none"/>
    </svg>
};

export default function GameCard({game, players, roomCode, mode}) {
    const {title,id,slug,hint,bot,color,max} = game;
    const path = "/games/" + slug;
    const word = id === "wordrush";
    const solo = bot && mode !== "Friends";
    const wordSolo = word && mode === "Solo";
    const playable = roomCode || (word && mode !== "Friends");
    return <article className={"arc-card art-"+id} style={{"--tint":color}}>
        <div className="arc-cover">
            <div className="arc-art" aria-hidden="true">{art[id]}</div>
            <span className={players ? "live" : ""}><Users size={13}/>{players ? players + " playing" : (bot || word ? "1" : "2") + "–" + max}</span>
        </div>
        <div className="arc-body">
            <h2>{title}</h2><p>{hint}</p>
            <div className="arc-actions">
                {solo && <Link to={path+"?solo"} className="arc-primary" aria-label={"Play "+title+" against computer"}><Bot size={17}/> Solo</Link>}
                {(word || mode !== "Solo") && <Link to={wordSolo ? path+"?solo" : playable ? path : "/room"} className={solo ? "arc-secondary" : "arc-primary"}>
                    {playable ? <Play size={14} fill="currentColor"/> : <ArrowUpRight size={16}/>}
                    {word && playable ? (roomCode && !wordSolo ? "Play in room" : "Play") : roomCode ? (solo ? "Friends" : "Play in room") : (solo ? "Rooms" : "Join a room")}
                </Link>}
            </div>
        </div>
    </article>;
}
