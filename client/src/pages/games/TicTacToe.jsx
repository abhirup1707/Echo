import GameTable from "./GameTable";
import Board from "../../components/games/tictactoe/TicTacToeGame";

export default function TicTacToe() {
    return <GameTable id="ttt" Board={Board}/>;
}
