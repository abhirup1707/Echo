const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");
const upload = require("./middleware/upload");
const path = require("path");
const registerScribbleEvents = require("./games/scribble/ScribbleEvents");
const registerSessionHandlers = require("./socket/sessionHandlers");
const registerTicTacToeEvents = require("./games/tictactoe/TicTacToeEvents");
const registerSnakeLadderEvents = require("./games/snakeandladder/SLEvents");
const registerPlaylistHandlers = require("./socket/playlistHandlers");
const registerUnoEvents = require("./games/uno/UnoEvents");
const registerChessEvents = require("./games/chess/ChessEvents");
const registerLudoEvents = require("./games/ludo/LudoEvents");
const registerCinemaEvents = require("./cinema/CinemaEvents");
const { getPublicCinemaState } = require("./cinema/CinemaManager");

const app = express();

app.use(cors({
    origin: true,
    credentials: true
}));
app.use(express.json());
app.use(
    "/uploads",
    (req, res, next) => {
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
        next();
    },
    express.static(
        path.join(__dirname, "uploads")
    )
);

const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: true,
        credentials: true,
        methods: ["GET", "POST"]
    }
});

io.on("connection", (socket) => {

    require("./games/RoomGames").register(io, socket);
    registerSessionHandlers(io, socket);

    registerScribbleEvents(io, socket);

    registerPlaylistHandlers(io, socket);

    registerTicTacToeEvents(io, socket);

    registerSnakeLadderEvents(io, socket);

    registerUnoEvents(io, socket);

    registerChessEvents(io, socket);

    registerLudoEvents(io, socket);

    registerCinemaEvents(io, socket);
    require("./games/GameChat")(io, socket);
    require("./games/Solo")(socket);
    require("./games/WordRush").register(io, socket);

});

const { getSession } = require("./rooms/SessionManager");

app.post(
    "/upload/:roomCode",
    upload.single("movie"),
    (req, res) => {

        if (!req.file) {

            return res.status(400).json({
                success: false,
                message: "No movie uploaded."
            });

        }

        const roomCode = req.params.roomCode;

        const videoUrl = `/uploads/${roomCode}/${req.file.filename}`;

        const session = getSession(roomCode);

        if (session) {

            session.currentMovie = {

                url: videoUrl,

                title: req.file.originalname

            };

            session.movieTime = 0;
            session.moviePlaying = false;
            session.movieUpdatedAt = Date.now();
            session.movieReadyMembers = [];



            io.to(roomCode).emit(
                "movie-changed",
                session.currentMovie
            );

            const cinemaState = getPublicCinemaState(roomCode);
            if (cinemaState) {
                io.to(roomCode).emit("cinema-state", cinemaState);
            }

        }

        res.json({

            success: true,

            videoUrl

        });

    }
);

app.get("/", (req, res) => {
    res.send("Echo Backend Running");
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
    console.log(`🚀 Echo Backend Running on Port ${PORT}`);
});