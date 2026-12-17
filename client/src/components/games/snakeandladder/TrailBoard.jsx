import { memo } from "react";

export function center(num) {
    const row = Math.floor((num - 1) / 10);
    const col = (num - 1) % 10;
    return { x: (row % 2 ? 9 - col : col) * 10 + 5, y: 95 - row * 10 };
}

function Trail({from, to, snake}) {
    const a = center(from), b = center(to);
    const dx = b.x - a.x, dy = b.y - a.y;
    const length = Math.hypot(dx,dy);
    const angle = Math.atan2(dy,dx) * 180 / Math.PI;
    const count = Math.ceil(length/3);
    const wave = "M0 0 " + Array.from({length:Math.ceil(length/15)},(_,i) => {
        const step = length / Math.ceil(length / 15);
        return "q" + step/2 + " " + (i%2 ? -4 : 4) + " " + step + " 0";
    }).join(" ");
    return <g transform={"translate("+a.x+" "+a.y+") rotate("+angle+")"} strokeLinecap="round">
        {snake ? <>
            <path data-trail={from} d={wave} fill="none" stroke="#1a1126" strokeWidth="2.3"/>
            <path d={wave} fill="none" stroke="#ff8b9c" strokeWidth="1.65"/>
            <path d={wave} fill="none" stroke="#a43966" strokeDasharray=".15 2" strokeWidth=".65"/>
            <ellipse rx="2" ry="1.6" fill="#ff9dad" stroke="#381929" strokeWidth=".26"/>
            <circle cx="-0.5" cy="-.76" r=".38" fill="#261530"/>
            <circle cx="-0.5" cy=".76" r=".38" fill="#261530"/>
        </> : <g stroke="#77e8d0" strokeWidth=".63">
            <path data-trail={from} d={"M0 0H"+length} stroke="none"/>
            <path d={"M0 -1.3H"+length+"M0 1.3H"+length}/>
            {Array.from({length:count},(_,i)=><path key={i} d={"M"+(i+.5)*length/count+" -1.3v2.6"}/>)}
        </g>}
    </g>;
}

export default memo(function TrailBoard({snakes,ladders}) {
    return <svg viewBox="0 0 100 100" width="100%" role="img" aria-label="Board from 1 to 100 with mint ladders and coral snakes">
        <defs>
            <linearGradient id="trail-light" x2=".5" y2="1"><stop stopColor="#463962"/><stop offset="1" stopColor="#302348"/></linearGradient>
            <linearGradient id="trail-dark" x2=".5" y2="1"><stop stopColor="#2e234a"/><stop offset="1" stopColor="#1c162f"/></linearGradient>
        </defs>
        {Array.from({length:100},(_,i) => {
            const {x,y} = center(i+1);
            return <g key={i}>
                <rect x={x-4.9} y={y-4.9} width="9.8" height="9.8" rx="1" fill={i===99 ? "#7146bc" : i%2 ? "url(#trail-light)" : "url(#trail-dark)"}/>
                <text x={x-4} y={y-1.6} fontSize="2.65" fontWeight="700" fill="#efeafb">{i+1}</text>
            </g>;
        })}
        {ladders.map(l => <Trail key={l.from} {...l}/>)}
        {snakes.map(s => <Trail key={s.from} {...s} snake/>)}
    </svg>;
});
