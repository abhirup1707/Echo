import CardTable from "./CardTable";
import { Card, CardBack } from "./Card";
import { useState, useEffect, useRef } from "react";
import { unoSounds } from "../../../utils/gameSounds";
import SpectatorBanner from "../SpectatorBanner";
import "./UnoGame.css";

const COLOR_MAP = {
    red: "#ef4444",
    blue: "#3b82f6",
    green: "#22c55e",
    yellow: "#eab308",
    wild: "#111111"
};

export default function UnoGame({ socket, roomCode, unoRoom, onLeave }) {
    const [selectedWildCard, setSelectedWildCard] = useState(null);

    const [isReshuffling, setIsReshuffling] = useState(false);

    const lastReshuffleCountRef = useRef(unoRoom.reshuffleCount || 0);
    const playedVictoryRef = useRef(false);

    useEffect(() => {
        if (unoRoom.status === "finished" && !playedVictoryRef.current) {
            playedVictoryRef.current = true;
            unoSounds.victory();
        } else if (unoRoom.status !== "finished") {
            playedVictoryRef.current = false;
        }
    }, [unoRoom.status]);

    const myId = socket.id;
    const players = unoRoom.players || [];
    const isSpectator = unoRoom.isSpectator || !players.some(p => p.id === myId);
    const me = players.find(p => p.id === myId);
    const myHand = me?.hand || [];
    const isMyTurn = !isSpectator && unoRoom.currentTurn === myId;
    const topCard = unoRoom.topCard;
    const activeColor = unoRoom.activeColor || topCard?.color || "red";

    const opponents = players.filter(p => p.id !== myId);

    // Reshuffle animation when draw deck is exhausted and discard pile is reshuffled
    useEffect(() => {
        if (unoRoom.reshuffleCount > lastReshuffleCountRef.current) {
            lastReshuffleCountRef.current = unoRoom.reshuffleCount;
            setIsReshuffling(true);
            const timer = setTimeout(() => setIsReshuffling(false), 1400);
            return () => clearTimeout(timer);
        }
    }, [unoRoom.reshuffleCount]);

    function isCardPlayable(card) {
        if (!isMyTurn) return false;
        if (!topCard) return true;
        if (card.color === "wild") return true;
        if (card.color === activeColor) return true;
        if (card.value === topCard.value) return true;
        return false;
    }

    function handleCardClick(card) {
        if (!isMyTurn) return;
        if (!isCardPlayable(card)) return;

        if (card.color === "wild") {
            // Require picking color (applies to Wild, Wild4, and Swap Hands)
            setSelectedWildCard(card);
            return;
        }

        if (["skip", "reverse", "draw2"].includes(card.type)) {
            unoSounds.actionCard();
        } else {
            unoSounds.cardPlay();
        }

        socket.emit("uno-play", {
            roomCode,
            cardId: card.id,
            chosenColor: null
        });
    }

    function handleColorSelect(chosenColor) {
        if (!selectedWildCard) return;

        if (selectedWildCard.type === "swap") {
            unoSounds.swapHands();
        } else {
            unoSounds.wildCard();
        }

        socket.emit("uno-play", {
            roomCode,
            cardId: selectedWildCard.id,
            chosenColor
        });
        setSelectedWildCard(null);
    }

    function handleDraw() {
        if (!isMyTurn) return;
        unoSounds.cardDraw();
        socket.emit("uno-draw", { roomCode });
    }

    function handleCallUno() {
        unoSounds.unoCall();
        socket.emit("uno-call-uno", { roomCode });
    }

    function handleRestart() {
        socket.emit("uno-play-again", { roomCode });
    }

    return (
        <CardTable room={unoRoom}>
            {isSpectator && (
                <SpectatorBanner
                    gameTitle="UNO"
                    isFinished={unoRoom.status === "finished"}
                    onExit={onLeave}
                />
            )}

            {/* ── TOP BAR ── */}
            <div className="uno-header">
                <div className="uno-header-left">
                    <button className="uno-back-btn" onClick={onLeave} title="Exit to Games">
                        ← Exit
                    </button>
                    <div className="uno-turn-badge">
                        <span className="uno-turn-dot" />
                        <strong>
                            {isMyTurn ? "Your Turn!"
                                : `${unoRoom.currentTurnUsername || "Waiting"}'s Turn`}
                        </strong>
                    </div>
                </div>

                <div className="uno-header-center">
                    <div className="uno-active-color-pill" style={{ borderColor: COLOR_MAP[activeColor] || "#fff" }}>

                        <div
                            className="uno-color-dot"
                            style={{ background: COLOR_MAP[activeColor] || "#fff" }}
                        />
                        <strong style={{ color: COLOR_MAP[activeColor] || "#fff" }}>
                            {activeColor ? activeColor.toUpperCase() : "ANY"}
                        </strong>
                    </div>

                    <div className="uno-direction-pill">
                        {unoRoom.direction === 1 ? "↻ Clockwise" : "↺ Counter-Clockwise"}
                    </div>
                </div>

                {!isSpectator && (
                    <div className="uno-header-right">
                        <button className="uno-call-btn" onClick={handleCallUno} title="Call UNO when on 1 card!">
                            Call UNO
                        </button>
                    </div>
                )}
            </div>

            {/* ── ACTION NOTIFICATION ── */}
            <div className="uno-action-ticker">
                {isReshuffling
                    ? "🔄 Reshuffling discard pile into draw deck..."
                    : (unoRoom.lastAction || "Game started!")}
            </div>

            {/* ── OPPONENTS CIRCLE ── */}
            <div className="uno-opponents-row">
                {opponents.map((p, idx) => {
                    const isTheirTurn = unoRoom.currentTurn === p.id;

                    return (
                        <div
                            key={p.id} data-seat={p.id}
                            className={`uno-opponent-card ${isTheirTurn ? "active-turn" : ""}`}
                        >
                            <div className="uno-mini-hand" aria-hidden="true">
                                {Array.from({length:Math.min(5,p.cardCount)},(_,i)=> <i key={i} style={{"--angle":(i-2)*9+"deg"}}/>)}
                            </div>
                            <div className="uno-opponent-avatar">
                                {p.username.charAt(0).toUpperCase()}
                            </div>
                            <div className="uno-opponent-details">
                                <strong>{p.username}</strong>
                                <span className="uno-card-count-badge">
                                    {p.cardCount} card{p.cardCount !== 1 ? "s" : ""}
                                </span>
                                {p.cardCount === 1 && <span className="uno-alert-badge">UNO!</span>}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* ── CENTER TABLE (DISCARD & DRAW PILE) ── */}
            <div className="uno-table">
                {/* Draw Pile */}
                <div
                    className={`uno-draw-pile ${!isSpectator && isMyTurn ? "clickable" : ""} ${isReshuffling ? "shuffling-deck" : ""}`}
                    onClick={() => !isSpectator && isMyTurn && handleDraw()}
                    title={!isSpectator && isMyTurn ? "Click to draw card" : isSpectator ? "Spectating" : "Wait for your turn"}
                >
                    <CardBack/>
                    <span className="uno-deck-label">
                        {isReshuffling ? "Shuffling..." : `Draw (${unoRoom.deckCount})`}
                    </span>
                </div>

                {/* Discard Pile (Top Card) */}
                <div className="uno-discard-pile">
                    {topCard && <Card top card={topCard}/>}
                </div>
            </div>

            {/* ── MY HAND (BOTTOM) ── */}
            {isSpectator ? (
                <div style={{
                    margin: "24px auto 0",
                    padding: "20px 24px",
                    maxWidth: 640,
                    width: "100%",
                    background: "rgba(15, 23, 42, 0.85)",
                    borderRadius: 18,
                    border: "1px solid rgba(168, 85, 247, 0.35)",
                    backdropFilter: "blur(16px)",
                    boxShadow: "0 12px 32px rgba(0, 0, 0, 0.5)"
                }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <span style={{ fontSize: 16 }}>👀</span>
                            <strong style={{ fontSize: 14, color: "#e9d5ff" }}>Live Match Roster ({players.length} Players)</strong>
                        </div>
                        <span style={{ fontSize: 12, color: "#34d399", background: "rgba(52, 211, 153, 0.1)", padding: "3px 10px", borderRadius: 12, border: "1px solid rgba(52, 211, 153, 0.2)", fontWeight: 700 }}>
                            Turn: {unoRoom.currentTurnUsername || "Waiting"}
                        </span>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: 8, marginBottom: 14 }}>
                        {players.map(p => {
                            const isTheirTurn = unoRoom.currentTurn === p.id;
                            return (
                                <div
                                    key={p.id}
                                    style={{
                                        padding: "8px 10px",
                                        borderRadius: 10,
                                        background: isTheirTurn ? "rgba(168, 85, 247, 0.25)" : "rgba(255, 255, 255, 0.04)",
                                        border: isTheirTurn ? "1px solid rgba(168, 85, 247, 0.6)" : "1px solid rgba(255, 255, 255, 0.08)",
                                        display: "flex",
                                        flexDirection: "column",
                                        gap: 2
                                    }}
                                >
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                        <span style={{ fontSize: 12, fontWeight: 700, color: "#f8fafc", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                            {p.username}
                                        </span>
                                        {p.isHost && <span style={{ fontSize: 10 }}>👑</span>}
                                    </div>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11, color: "#94a3b8" }}>
                                        <span>🎴 {p.cardCount} cards</span>
                                        {p.cardCount === 1 && <span style={{ color: "#ef4444", fontWeight: 800 }}>UNO!</span>}
                                        {isTheirTurn && <span style={{ color: "#38bdf8", fontWeight: 700 }}>Active</span>}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <div style={{ textAlign: "center", fontSize: 12, color: "#94a3b8" }}>
                        ⏳ You will automatically enter the Start Game page as soon as this match finishes!
                    </div>
                </div>
            ) : (
                <div className="uno-my-hand-section">
                    <div className="uno-hand-header">
                        <span>
                            Your Hand ({myHand.length} cards)
                        </span>
                        {isMyTurn && <span className="uno-hint-text">Play a card or draw</span>}
                    </div>

                    <div className="uno-cards-fan">
                        {myHand.map(card => <Card key={card.id} card={card}
                            playable={isCardPlayable(card)} play={handleCardClick}/>)}
                    </div>
                </div>
            )}

            {/* ── COLOR PICKER MODAL (WILD, WILD DRAW 4 & ROTATE SWAP HANDS) ── */}
            {selectedWildCard && (
                <div className="uno-modal-backdrop">
                    <div className="uno-color-picker-modal">
                        <h3>
                            {selectedWildCard.type === "swap"
                                ? "🔀 Wild Swap Hands"
                                : selectedWildCard.type === "wild4"
                                ? "★ Choose Color for Wild Draw 4 (+4)"
                                : "★ Choose Color for Wild Card"}
                        </h3>

                        {selectedWildCard.type === "swap" && (
                            <p style={{ color: "#c4b5fd", fontSize: "14px", margin: "-6px 0 16px 0", lineHeight: 1.5 }}>
                                All players will pass their hands <strong>{unoRoom.direction === 1 ? "Clockwise ↻" : "Counter-Clockwise ↺"}</strong>!
                                <br />
                                <span style={{ fontSize: "12px", opacity: 0.85 }}>You will receive the previous player's hand.</span>
                            </p>
                        )}

                        <p style={{ color: "#94a3b8", fontSize: "13px", margin: "0 0 14px 0" }}>
                            Choose the next active color:
                        </p>

                        <div className="uno-color-grid">
                            {["red", "blue", "green", "yellow"].map(c => (
                                <button
                                    key={c}
                                    className="uno-pick-color-btn"
                                    style={{ background: COLOR_MAP[c] }}
                                    onClick={() => handleColorSelect(c)}
                                >
                                    {c.toUpperCase()}
                                </button>
                            ))}
                        </div>

                        <button
                            className="uno-cancel-swap-btn"
                            style={{ marginTop: 18, width: "100%" }}
                            onClick={() => setSelectedWildCard(null)}
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            )}

            {/* ── WINNER OVERLAY ── */}
            {unoRoom.status === "finished" && (
                <div className="uno-winner-overlay">
                    <div className="uno-winner-card">
                        <div className="uno-trophy-icon">🏆</div>
                        <h2>{unoRoom.winner?.username} Won!</h2>
                        <p>First to discard all cards!</p>
                        <div className="uno-winner-actions">
                            <button className="uno-restart-btn" onClick={handleRestart}>
                                🔄 Play Again
                            </button>
                            <button className="uno-exit-btn" onClick={onLeave}>
                                ⬅ Back to Games
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </CardTable>
    );
}
