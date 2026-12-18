import assert from "node:assert/strict";
import test from "node:test";
import { createSolo } from "./solo.js";

test("each offline board starts immediately without a room or a server", () => {
    const local = createSolo("CRANE");
    const received = [];
    local.on("solo:state", (kind, state) => {
        assert.equal(state.status, "playing");
        assert.deepEqual(state.players.map(p => p.id), [local.id, "cpu"]);
        received.push(kind);
    });
    const boards = ["chess", "ttt", "ludo", "sl", "uno"];
    for (const kind of boards) {
        local.emit("solo:start", kind);
        local.emit("solo:leave");
    }
    assert.deepEqual(received, boards);
});

test("offline turns preserve previous snapshots and leaving cancels the bot", t => {
    t.mock.timers.enable({apis: ["setTimeout"]});
    const local = createSolo("CRANE");
    const turns = [];
    local.on("solo:state", (_, state) => turns.push(state));
    local.emit("solo:start", "ttt");
    local.emit("solo:action", "ttt-move", {index: 0});
    assert.equal(turns[0].board[0], null);
    assert.equal(turns[1].board[0], "X");
    local.emit("solo:leave");
    t.mock.timers.tick(2000);
    assert.equal(turns.length, 2);
});

test("offline Word Rush starts a timed round, checks guesses and resets on exit", t => {
    t.mock.timers.enable({apis: ["setTimeout", "Date"], now: 1000});
    const local = createSolo("CRANE");
    let state, error;
    local.on("rush:state", next => { state = next; });
    local.on("rush:error", message => { error = message; });
    local.emit("rush:join", null);
    assert.equal(state.leader, local.id);
    local.emit("rush:start", 90);
    assert.equal(state.remaining, 90000);
    local.emit("rush:guess", state.round, "XXXXX");
    assert.match(error, /English word/);
    local.emit("rush:guess", state.round, "CRANE");
    assert.equal(state.guesses.length, 1);
    local.emit("rush:leave");
    local.emit("rush:join", null);
    t.mock.timers.tick(91000);
    assert.equal(state.phase, "ready");
    assert.deepEqual(state.guesses, []);
});
