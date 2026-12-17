import { Ban, Repeat2, RefreshCw, Sparkles, AudioLines } from "lucide-react";
import "./Card.css";

const marks = {skip:Ban, reverse:RefreshCw, swap:Repeat2, wild:Sparkles};

export function CardBack() {
    return <div className="echo-card echo-back" aria-hidden="true"><AudioLines /></div>;
}

export function Card({card, play, playable, top=false}) {
    const Mark = marks[card.type];
    const value = card.type === "wild4" ? "+4" : card.type === "draw2" ? "+2" : card.value;
    const icon = Mark ? <Mark strokeWidth={3}/> : value;
    const Tag = top ? "div" : "button";
    return <Tag className={"echo-card echo-face ink-"+card.color+(top ? " echo-top" : "")}
        data-card={card.id} aria-label={card.color+" "+card.value}
        {...(!top && {type:"button",disabled:!playable,onClick:()=>play(card)})}>
        <span>{icon}</span>
        <strong className={String(value).length > 1 && !Mark ? "double" : ""}>{icon}</strong>
        <span>{icon}</span>
    </Tag>;
}
