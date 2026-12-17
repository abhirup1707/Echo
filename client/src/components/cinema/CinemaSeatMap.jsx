import { Film, Armchair, ArrowRight } from "lucide-react";
import { CINEMA_SEAT_CONFIG } from "../../utils/cinemaSeats";
import "./CinemaSeatMap.css";

export default function CinemaSeatMap({
    seatClaims, mySeatId, myHasTicket, activeViewingSeatId, participants, isAdmin,
    hallAlreadyOpen, featureTitle, onSeatPreview, onSeatSelect, onConfirmTicket,
    onChangeSeat, onEnterHall, onOpenFeaturePicker, roomCode
}) {
    const chosen = mySeatId || activeViewingSeatId;
    const ready = participants.filter(p=>p.hasTicket);
    function chair(row, n) {
        const id = row + n;
        const occupant = seatClaims[id];
        const mine = id === mySeatId;
        return <button key={id} title={id + (occupant ? " · " + occupant.username : "")}
            aria-label={"Seat " + id} aria-pressed={mine} disabled={!!occupant && !mine}
            className={mine ? "mine" : occupant ? "taken" : ""}
            onClick={()=>{onSeatPreview(id);onSeatSelect(id);}}>{n}</button>;
    }
    return <section className="csm-container">
        <header>
            <div><small>{roomCode ? "ROOM " + roomCode : "SOLO PREVIEW"}</small><h2>{featureTitle}</h2></div>
            {isAdmin && <button onClick={onOpenFeaturePicker}><Film size={16}/> Movie</button>}
        </header>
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
        <div className="csm-friends">{participants.map(p=>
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
