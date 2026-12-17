const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { createSession, sessions } = require("../rooms/SessionManager");
const crypto = require("node:crypto");
const { mock } = require("node:test");
const pick = mock.method(crypto, "randomInt", () => 0);
const { register, mark } = require("./WordRush");
pick.mock.restore();

test("exact matches consume repeated letters first", () => {
    assert.deepEqual(mark("APPLE", "PUPPY"), ["near","miss","hit","miss","miss"]);
    assert.deepEqual(mark("APPLE", "ALLEY"), ["hit","near","miss","near","miss"]);
});

test("a room shares a deadline but keeps guesses private and awards faster solves more points", t => {
    let time = 100000;
    t.mock.method(Date, "now", () => time);
    const room = createSession("a", "Alex", "Test");
    room.members.push({id:"b", username:"Alex"});
    const states = {};
    const io = {to: id => ({emit(event, data) {
        if (event === "rush:state") states[id] = data;
    }})};
    function player(id) {
        const socket = Object.assign(new EventEmitter(), {id});
        register(io, socket);
        socket.emit("rush:join", room.code);
        return socket;
    }
    const a = player("a"), b = player("b");
    t.after(() => {
        a.emit("disconnect");
        b.emit("disconnect");
        delete sessions[room.code];
    });
    b.emit("rush:start", 90);
    a.emit("rush:start", 30);
    assert.equal(states.a.phase, "ready");
    a.emit("rush:start", 60);
    const round = states.a.round;
    assert.equal(states.b.round, round);
    assert.equal(states.b.remaining, 60000);
    time += 60001;
    a.emit("rush:guess", round, "APPLE");
    assert.equal(states.a.phase, "finished");
    assert.equal(states.a.guesses.length, 0);
    assert.equal(states.a.score, 0);
    a.emit("rush:start", 90);
    a.emit("rush:guess", states.a.round, "XXXXX");
    assert.equal(states.a.guesses.length, 0);
    a.emit("rush:guess", states.a.round, "ADIEU");
    assert.equal(states.b.guesses.length, 0);
    assert.equal(states.b.answer, undefined);
    assert.equal(states.a.guesses.length, 1);
    // With the first available word selected, the rounds alternate APPLE and BEACH.
    time += 9000;
    a.emit("rush:guess", states.a.round, "BEACH");
    assert.equal(states.a.score, 900);
    assert.equal(states.b.answer, undefined);
    time += 9000;
    b.emit("rush:guess", states.b.round, "BEACH");
    assert.equal(states.b.score, 800);
    assert.equal(states.a.phase, "finished");
    assert.equal(states.a.answer, "BEACH");
    a.emit("rush:start", 120);
    assert.equal(states.b.remaining, 120000);
});
