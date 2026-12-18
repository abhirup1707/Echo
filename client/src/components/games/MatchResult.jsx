import { Eye, Trophy } from "lucide-react";
import "./MatchResult.css";

export function Audience({ viewers }) {
    if (!viewers?.length) return null;
    return <div className="match-viewers"><Eye size={16}/> Watching · {viewers.map(v=>v.username).join(", ")}</div>;
}

export default function MatchResult({winner, title, detail}) {
    return <section className="match-poster" role="status">
        <Trophy size={33}/>
        <div><small>{title}</small><strong>{winner ? winner === "You" ? "You win!" : winner+" wins!" : "Draw"}</strong>
        {detail && <span>{detail}</span>}</div>
    </section>;
}
