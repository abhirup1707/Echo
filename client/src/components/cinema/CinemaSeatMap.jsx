import { useState } from "react";
import { Film, Armchair, ArrowRight } from "lucide-react";
import { CINEMA_SEAT_CONFIG } from "../../utils/cinemaSeats";
import "./CinemaSeatMap.css";

export default function CinemaSeatMap({
    seatClaims, mySeatId, myHasTicket, activeViewingSeatId, participants, isAdmin,
    hallAlreadyOpen, featureTitle, onSeatPreview, onSeatSelect, onConfirmTicket,
    onChangeSeat, onEnterHall, onOpenFeaturePicker, roomCode
}) {
    const [inspected, inspect] = useState(null);
    const chosen = mySeatId || activeViewingSeatId;
    const ready = participants.filter(p=>p.hasTicket);
    function chair(row, n) {
        const id = row + n;
        const occupant = seatClaims[id];
        const mine = id === mySeatId;
        return <button key={id} title={id + (occupant ? " · " + occupant.username : "")}
            aria-label={"Seat " + id + (occupant ? " · "+occupant.username : "")} aria-pressed={mine}
            onFocus={()=>inspect(occupant ? id : null)} onMouseEnter={()=>inspect(occupant ? id : null)}
            className={mine ? "mine" : occupant ? "taken" : ""}
            onClick={()=>{
                if (occupant && !mine) return inspect(id);
                onSeatPreview(id);onSeatSelect(id);
            }}>{occupant && !mine ? occupant.username?.slice(0,1) : n}</button>;
    }
    return <section className="csm-container">
        <header>
            <div><small>{roomCode ? "ROOM " + roomCode : "SOLO PREVIEW"}</small><h2>{featureTitle}</h2></div>
            {isAdmin && <button onClick={onOpenFeaturePicker}><Film size={16}/> Movie</button>}
        </header>
        <div className="seat-occupants" aria-live="polite">
            {inspected && seatClaims[inspected] && <strong>{inspected} · {seatClaims[inspected].username}</strong>}
            {Object.entries(seatClaims).map(([id,person]) =>
                <button key={id} onClick={()=>inspect(id)} aria-pressed={inspected === id}>
                    <b>{id}</b> {person.username}{person.confirmed && " ✓"}
                </button>)}
        </div>
        <div className="csm-map">
            <div className="csm-screen">SCREEN</div>
            {CINEMA_SEAT_CONFIG.map(({row,leftSeats,rightSeats})=>
                <div key={row} className="csm-row">
                    <div>{leftSeats.map(n=>chair(row,n))}</div>
                    <b>{row}</b>
                    <div>{rightSeats.map(n=>chair(row,n))}</div>
                </div>)}
        </div>
        <div className="csm-key"><span>Available</span><span>Your seat</span><span>Friends</span></div>
        <div className="csm-friends">{participants.filter(p=>!p.seatId).map(p=>
            <span key={p.socketId || p.username}>{p.username} · {p.seatId || "Choosing"}{p.hasTicket && " ✓"}</span>)}</div>
        <footer>
            <div><Armchair size={19}/> {mySeatId || "Choose a seat"} <small>{ready.length} ready</small></div>
            {myHasTicket && <button onClick={onChangeSeat}>Change seat</button>}
            {isAdmin && <button className="enter-btn" disabled={!mySeatId} onClick={onEnterHall}>
                {hallAlreadyOpen ? "Rejoin" : roomCode ? "Start screening" : "Enter theater"} <ArrowRight size={16}/>
            </button>}
            {!isAdmin && !myHasTicket && <button className="enter-btn" disabled={!mySeatId} onClick={()=>onConfirmTicket(chosen)}>
                {hallAlreadyOpen ? "Join screening" : "Confirm seat"}
            </button>}
            {!isAdmin && myHasTicket && <small>Waiting for host</small>}
        </footer>
    </section>;
}
