import GameTable from "./GameTable";
import Board from "../../components/games/uno/UnoGame";

export default function Uno() {
    return <GameTable id="uno" Board={Board}/>;
}
