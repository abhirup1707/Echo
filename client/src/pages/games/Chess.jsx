import GameTable from "./GameTable";
import Board from "../../components/games/chess/ChessGame";

export default function Chess() {
    return <GameTable id="chess" Board={Board}/>;
}
