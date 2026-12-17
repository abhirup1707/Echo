const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const register = require("./Solo");

function play(t, game) {
    const socket = new EventEmitter();
    socket.id = "test";
    register(socket);
    t.mock.timers.enable({apis:["setTimeout"]});
    let state;
    socket.on("solo:state", (kind, data) => { state = structuredClone(data); });
    socket.emit("solo:start", game);
    return {
        socket, get state() { return state; },
        move: (action, data = {}) => socket.emit("solo:action", game+"-"+action, data),
        tick: () => t.mock.timers.tick(2000)
    };
}

test("Chess rejects wrong colors and returns a legal reply to e4", t => {
    const g = play(t,"chess");
    g.move("move",{from:12,to:28});
    assert.equal(g.state.lastMove,null);
    g.move("move",{from:52,to:36});
    assert.equal(g.state.turn,"b");
    g.tick();
    assert.equal(g.state.lastMove.color,"b");
    assert.equal(g.state.turn,"w");
    g.move("resign");
    g.move("play-again");
    assert.equal(g.state.lastMove,null);
});

test("Tic-Tac-Toe blocks a line and cancels pending turns on exit", t => {
    const g = play(t,"ttt");
    g.move("move",{index:0});
    g.move("move",{index:1});
    g.tick();
    assert.equal(g.state.board[4],"O");
    g.move("move",{index:1});
    g.tick();
    assert.equal(g.state.board[2],"O");
    g.move("move",{index:7});
    const before = g.state;
    g.socket.emit("solo:leave");
    g.tick();
    assert.equal(g.state,before);
});

test("Ludo passes an unplayable roll, releases a token and grants a bonus roll", t => {
    const g = play(t,"ludo");
    const rolls = [0,.99,0];
    t.mock.method(Math,"random",()=>rolls.shift() ?? 0);
    g.move("roll");
    g.tick();
    g.tick();
    assert.equal(g.state.diceValue,6);
    g.tick();
    assert.equal(g.state.players[1].tokens.filter(token=>token.step===0).length,1);
    assert.equal(g.state.currentTurn,"cpu");
    g.tick();
    g.tick();
    assert.equal(g.state.currentTurn,"test");
    assert.equal(g.state.players[1].tokens[0].step,1);
});

test("Snakes & Ladders resolves a ladder and rolls once for the computer", t => {
    const g = play(t,"sl");
    t.mock.method(Math,"random",()=>.2);
    g.move("roll");
    assert.equal(g.state.players[0].position,23);
    g.move("roll");
    g.tick();
    assert.equal(g.state.players[1].position,23);
    assert.equal(g.state.currentTurn,0);
    assert.equal(g.state.dice.id,2);
});

test("UNO keeps the computer hand private and handles draw, skip, wild, win and replay", t => {
    const uno = require("./uno/UnoManager");
    const number = (id,color) => ({id,color,type:"number",value:id});
    t.mock.method(uno, "startUnoGame", room => {
        room.gameId++;
        room.status = "playing";
        room.winner = null;
        room.activeColor = "red";
        room.currentTurnIndex = 0;
        room.discardPile = [number("1","red")];
        room.deck = [number("5","green"),number("6","yellow")];
        room.players[0].hand = [number("2","red"),number("4","blue")];
        room.players[1].hand = [
            {id:"skip",color:"red",type:"skip",value:"skip"},
            {id:"wild",color:"wild",type:"wild",value:"wild"},
            number("7","blue")
        ];
    });
    const g = play(t,"uno");
    assert.deepEqual(g.state.players[1].hand,[]);
    g.move("play",{cardId:"4"});
    assert.equal(g.state.topCard.id,"1");
    g.move("play",{cardId:"2"});
    g.move("draw");
    assert.equal(g.state.players[0].cardCount,1);
    g.tick();
    assert.equal(g.state.topCard.id,"skip");
    assert.equal(g.state.currentTurn,"cpu");
    g.tick();
    assert.equal(g.state.activeColor,"blue");
    assert.equal(g.state.players[1].hasCalledUno,true);
    g.move("draw");
    g.tick();
    assert.equal(g.state.winner.id,"cpu");
    g.move("play-again");
    assert.equal(g.state.gameId,2);
    assert.equal(g.state.status,"playing");
});

test("UNO computer draws when blocked and a wild requires a valid color", t => {
    const uno = require("./uno/UnoManager");
    t.mock.method(uno, "startUnoGame", room => {
        room.activeColor = "red";
        room.discardPile = [{color:"red",value:"2"}];
        room.deck = [{id:"3",color:"yellow",value:"3"}];
        room.players[0].hand = [{id:"w",type:"wild",color:"wild",value:"wild"},{id:"1",color:"red",value:"1"}];
        room.players[1].hand = [{id:"4",color:"blue",value:"4"}];
    });
    const g = play(t,"uno");
    g.move("play",{cardId:"w",chosenColor:"purple"});
    assert.equal(g.state.players[0].cardCount,2);
    g.move("play",{cardId:"w",chosenColor:"green"});
    g.tick();
    assert.equal(g.state.currentTurn,"test");
    assert.equal(g.state.players[1].cardCount,2);
    assert.equal(g.state.activeColor,"green");
});
