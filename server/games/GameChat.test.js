const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { createSession, sessions } = require("../rooms/SessionManager");
const register = require("./GameChat");

const tables = {
    chess: require("./chess/ChessManager"),
    ludo: require("./ludo/LudoManager"),
    sl: require("./snakeandladder/SLManager"),
    ttt: require("./tictactoe/TicTacToeManager"),
    uno: require("./uno/UnoManager"),
    scribble: require("./scribble/ScribbleManager")
};

test("game messages only reach current room members at the same table", t => {
    const session = createSession("p1", "Jade", "Chat test");
    const code = session.code;
    session.members.push({id:"p2",username:"Jade"}, {id:"p3",username:"Guest"});
    const events = [];
    const io = {to: id => ({emit:(event,data)=>events.push({id,event,data})})};
    const socket = Object.assign(new EventEmitter(), {id:"p1"});
    register(io,socket);
    const rush = require("./WordRush");
    rush.register(io,socket);
    t.after(()=>{
        socket.emit("disconnect");
        delete sessions[code];
    });
    function send(game,text = "hello") {
        let result;
        socket.emit("game-chat:send",{roomCode:code,game,text,name:"fake"},err=>{result=err;});
        return result;
    }
    assert.ok(send("chess"));
    for (const [id,manager] of Object.entries(tables)) {
        const table = id === "scribble" ? manager.createScribbleRoom(code,"p1") : manager.createRoom(code);
        table.players = [{id:"p1"},{id:"p2"},{id:"kicked"}];
        t.after(()=> (manager.deleteRoom || manager.deleteScribbleRoom)(code));
        events.length = 0;
        assert.equal(send(id), null);
        assert.deepEqual(events.map(e=>e.id),["p1","p2"]);
        assert.ok(events.every(e=>e.event==="game-chat:message" && e.data.name==="Jade" && e.data.game===id));
        table.players.shift();
        assert.ok(send(id));
    }
    socket.emit("rush:join",code);
    events.length = 0;
    assert.ok(send("wordrush","   "));
    assert.ok(send("wordrush","x".repeat(401)));
    assert.equal(send("wordrush"),null);
    assert.deepEqual(events.map(e=>e.id),["p1"]);
    assert.equal(events[0].event,"game-chat:message");
    assert.deepEqual(session.chat,[]);
    assert.equal(session.messages,undefined);
    session.members.shift();
    assert.ok(send("wordrush"));
});
