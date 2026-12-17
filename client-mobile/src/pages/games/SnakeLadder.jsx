import GameTable from "./GameTable";
import Board from "../../components/games/snakeandladder/SnakeLadderGame";

export default function SnakeLadder() {
    return <GameTable id="sl" Board={Board}/>;
}
