const test = require("node:test");
const assert = require("node:assert/strict");
const {boards,leaveBoard} = require("./RoomGames");
const {getMinigamesStatus} = require("./GameStatusTracker");

const io = { to: () => ({emit(){}}) };
function table(t, game, count) {
    const [manager] = boards[game];
    const room = manager.createRoom("TABLE");
    room.status = "playing";
    room.players = Array.from({length:count}, (_,i) => ({
        id:String(i),username:"Player "+i,hand:[],tokens:[],color:i?"b":"w",symbol:i?"O":"X"
    }));
    room.spectators = [{id:"watch",username:"W",watchOnly:true}];
    t.after(()=>manager.deleteRoom("TABLE"));
    return room;
}
function exit(game,id) {
    leaveBoard(io,{id:String(id),leave(){}},game,"TABLE");
}

for (const game of ["ludo","uno","sl"]) {
    test(game+": removing earlier players preserves turn, departing owner passes once", t => {
        const room = table(t,game,4);
        const index = boards[game][3];
        room[index] = 2;
        exit(game,0);
        assert.equal(room.players[room[index]].id,"2");
        exit(game,2);
        assert.equal(room.players[room[index]].id,"3");
        exit(game,2);
        assert.equal(room.players.length,2);
        assert.equal(room.status,"playing");
        exit(game,"watch");
        assert.equal(room.spectators.length,0);
        assert.equal(room.players[room[index]].id,"3");
    });
}
test("reverse UNO passes backwards, recycles departed hand, clears pending wild", t => {
    const room = table(t,"uno",3);
    room.players[0].hand = [{id:1}];
    room.direction = -1;
    room.pendingWild = {playerId:"0"};
    exit("uno",0);
    assert.equal(room.players[room.currentTurnIndex].id,"2");
    assert.equal(room.pendingWild,null);
    assert.equal(room.deck[0].id,1);
});

test("a Ludo roll cannot transfer to the next person", t => {
    const room = table(t,"ludo",3);
    Object.assign(room,{diceRolled:true,diceValue:6,sixCount:2});
    exit("ludo",0);
    assert.equal(room.diceRolled,false);
    assert.equal(room.diceValue,null);
    assert.equal(room.sixCount,0);
});

for (const game of Object.keys(boards)) {
    test(game+": an explicit viewer never becomes a substitute player", t => {
        const room = table(t,game,2);
        exit(game,0);
        assert.equal(room.status,"waiting");
        const match = getMinigamesStatus("TABLE").matches.find(m=>m.id===game);
        assert.deepEqual(match.players,["1"]);
        assert.deepEqual(match.spectators,["watch"]);
        assert.equal(match.live,false);
        exit(game,1);
        exit(game,"watch");
        assert.ok(!boards[game][0].getRoom("TABLE"));
    });
}
