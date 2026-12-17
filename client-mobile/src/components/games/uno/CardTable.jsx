import { Component, createRef } from "react";

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const center = box => [box.left + box.width / 2, box.top + box.height / 2];
const rect = node => node?.getBoundingClientRect();

// Measure before React removes the played card or rearranges a hand.
export default class CardTable extends Component {
    table = createRef();
    flights = new Set();

    getSnapshotBeforeUpdate(previous) {
        if (previous.room === this.props.room || reduced()) return null;
        const root = this.table.current;
        const hand = new Map([...root.querySelectorAll(".uno-cards-fan [data-card]")].map(el=>[el.dataset.card,rect(el)]));
        const opponent = [...root.querySelectorAll("[data-seat]")].find(el=>el.dataset.seat === previous.room.currentTurn);
        return {hand, opponent:rect(opponent), top:root.querySelector(".echo-top")?.cloneNode(true)};
    }

    componentDidMount() {
        if (!reduced()) this.moveCards();
    }

    componentDidUpdate(previous, state, snapshot) {
        if (snapshot) this.moveCards(previous.room, snapshot);
    }

    componentWillUnmount() {
        for (const finish of this.flights) finish();
    }

    fly(node, start, end, delay, duration, reveal = false, shrink = false) {
        if (!start || !end || !node) return;
        const clone = node.cloneNode(true);
        const [x,y] = center(start), [u,v] = center(end);
        const size = shrink ? start : end;
        Object.assign(clone.style,{position:"fixed",top:"0",left:"0",margin:"0",
            width:size.width+"px",height:size.height+"px",zIndex:11000,pointerEvents:"none"});
        clone.setAttribute("aria-hidden","true");
        clone.inert = true;
        document.body.appendChild(clone);
        const pose = (a,b,angle,scale) => "translate3d("+(a-size.width/2)+"px,"+(b-size.height/2)+"px,0) rotate("+angle+"deg) scale("+scale+")";
        const flight = clone.animate([
            {transform:pose(x,y,-9,reveal ? .52 : 1),opacity:delay ? 0 : 1},
            {transform:pose((x+u)/2,(y+v)/2-30,7,1.08),opacity:1,offset:.5},
            {transform:pose(u,v,shrink ? -6 : 4,shrink ? .25 : 1),opacity:shrink ? .1 : 1}
        ],{delay,duration,easing:"cubic-bezier(.24,.68,.32,1)",fill:"both"});
        const hide = shrink ? null : node.animate([{opacity:0},{opacity:0}],{duration:duration+delay});
        const finish = () => {
            this.flights.delete(finish);
            flight.cancel();
            hide?.cancel();
            clone.remove();
        };
        this.flights.add(finish);
        flight.onfinish = finish;
    }

    moveCards(before, snapshot) {
        const room = this.props.room;
        const root = this.table.current;
        const deal = !before || before.gameId !== room.gameId;
        const deck = root.querySelector(".echo-back");
        const pile = root.querySelector(".echo-top");
        const from = rect(deck);
        const played = !deal && before.topCard?.id !== room.topCard?.id;
        if (played && pile) {
            const previous = snapshot.top;
            if (previous) {
                previous.classList.remove("echo-top");
                Object.assign(previous.style,{position:"absolute",inset:0,pointerEvents:"none"});
                pile.before(previous);
                const cleanup = () => { previous.remove(); this.flights.delete(cleanup); };
                this.flights.add(cleanup);
                previous.animate([{opacity:1},{opacity:1}],340).onfinish = cleanup;
            }
            const origin = snapshot.hand.get(room.topCard.id);
            this.fly(pile,origin || snapshot.opponent,rect(pile),0,340,!origin);
        }
        const fan = root.querySelector(".uno-cards-fan");
        if (fan) {
            const cards = [...fan.querySelectorAll("[data-card]")];
            const incoming = cards.filter(el=>deal || !snapshot.hand.has(el.dataset.card));
            if (!deal && incoming.length) fan.scrollLeft = fan.scrollWidth;
            const bounds = rect(fan);
            incoming.forEach((el,i)=>{
                const to = rect(el);
                if (to.right > bounds.left && to.left < bounds.right)
                    this.fly(el,from,to,(deal ? 95 : 65)*i+(played ? 240 : 0),340,true);
            });
        }
        for (const seat of root.querySelectorAll("[data-seat]")) {
            const count = state => state?.players.find(p=>p.id === seat.dataset.seat)?.cardCount || 0;
            const added = count(room) - (deal ? 0 : count(before));
            const to = rect(seat.querySelector(".uno-mini-hand") || seat);
            if (to.right < 0 || to.left > innerWidth) continue;
            for (let i=0; i<Math.min(added,deal ? 3 : 4); i++)
                this.fly(deck,from,to,i*105+(played ? 250 : 0),320,false,true);
        }
    }

    render() {
        return <div className="uno-game-container" ref={this.table}>{this.props.children}</div>;
    }
}
