import React, { useEffect, useState, useMemo } from "react";
import { FaTicketAlt, FaForward, FaFilm } from "react-icons/fa";
import "./TicketQueueLobby.css";

const DIALOGUE_STEPS = [
    {
        step: 0,
        patronLine: "Two front-center seats please! 🍿",
        clerkLine: "Printing free passes now...",
        statusText: "Approaching Echo CineVerse Box Office..."
    },
    {
        step: 1,
        patronLine: "Awesome! Can't wait for this movie!",
        clerkLine: "🎟️ Pass stamped! Enjoy the show!",
        statusText: "Guests ahead picking up their free passes..."
    },
    {
        step: 2,
        patronLine: "Our friends' turn is up next!",
        clerkLine: "Free admission ready for your session!",
        statusText: "Advancing to the front of the ticket line..."
    },
    {
        step: 3,
        patronLine: "Step right up — Counter #1 is open!",
        clerkLine: "Welcome to CineVerse 3D! Pick your seats!",
        statusText: "You're at the counter! Opening seat map..."
    }
];

function CharacterSprite({
    variant = 0,
    shirtColor = "#7c3aed",
    hairColor = "#1e1b2e",
    skinColor = "#eab89a",
    label = "",
    isMe = false,
    walking = false,
    holdingTicket = false,
    holdingPopcorn = false,
    speech = ""
}) {
    return (
        <div className={`queue-char-wrapper variant-${variant} ${walking ? "is-walking" : ""}`}>
            {speech && (
                <div className={`queue-speech-bubble ${isMe ? "me-bubble" : ""}`}>
                    {speech}
                </div>
            )}

            {label && (
                <div className={`queue-char-tag ${isMe ? "is-me" : ""}`}>
                    {isMe ? `★ ${label} (You)` : label}
                </div>
            )}

            <svg viewBox="0 0 90 155" className="queue-char-svg" aria-hidden="true">
                {/* Shadow */}
                <ellipse cx="45" cy="147" rx="22" ry="6" fill="rgba(0,0,0,0.45)" />

                {/* Legs */}
                <rect x="30" y="102" width="11" height="38" rx="5.5" fill="#171a26" className="char-leg-left" />
                <rect x="49" y="102" width="11" height="38" rx="5.5" fill="#171a26" className="char-leg-right" />
                {/* Sneakers */}
                <rect x="27" y="135" width="17" height="9" rx="4.5" fill="#f1f5f9" className="char-leg-left" />
                <rect x="47" y="135" width="17" height="9" rx="4.5" fill="#f1f5f9" className="char-leg-right" />

                {/* Torso / Jacket */}
                <rect x="23" y="54" width="44" height="54" rx="14" fill={shirtColor} />
                {/* Inner zipper/collar highlight */}
                <path d="M45 55 L45 106" stroke="rgba(255,255,255,0.18)" strokeWidth="2" />

                {/* Left Arm */}
                <g className="char-arm-left">
                    <rect x="13" y="57" width="11" height="36" rx="5.5" fill={shirtColor} />
                    <circle cx="18.5" cy="96" r="5" fill={skinColor} />
                </g>

                {/* Right Arm (animated ticket/popcorn holder) */}
                <g className="char-arm-right">
                    <rect x="66" y="57" width="11" height="36" rx="5.5" fill={shirtColor} />
                    <circle cx="71.5" cy="96" r="5" fill={skinColor} />
                    {holdingTicket && (
                        <g transform="translate(66, 76) rotate(-14)">
                            <rect x="0" y="0" width="19" height="12" rx="2" fill="#fbbf24" stroke="#fef08a" strokeWidth="1.2" />
                            <line x1="4" y1="4" x2="14" y2="4" stroke="#78350f" strokeWidth="1.5" />
                            <line x1="4" y1="8" x2="11" y2="8" stroke="#78350f" strokeWidth="1.2" />
                        </g>
                    )}
                    {holdingPopcorn && !holdingTicket && (
                        <g transform="translate(62, 72)">
                            <polygon points="2,8 18,8 15,24 5,24" fill="#dc2626" />
                            <line x1="7" y1="8" x2="7.5" y2="24" stroke="#f8fafc" strokeWidth="2.5" />
                            <line x1="13" y1="8" x2="12.5" y2="24" stroke="#f8fafc" strokeWidth="2.5" />
                            <circle cx="6" cy="5" r="4" fill="#fde047" />
                            <circle cx="11" cy="4" r="4.5" fill="#fef08a" />
                            <circle cx="15" cy="6" r="3.8" fill="#facc15" />
                        </g>
                    )}
                </g>

                {/* Head */}
                <circle cx="45" cy="31" r="19" fill={skinColor} />

                {/* Hair styles */}
                {variant % 3 === 0 && (
                    <path
                        d="M25 29 C25 11, 65 11, 65 29 C60 20, 32 18, 25 29 Z"
                        fill={hairColor}
                    />
                )}
                {variant % 3 === 1 && (
                    <>
                        <path d="M24 30 C24 9, 66 9, 66 30 Z" fill={hairColor} />
                        <rect x="42" y="13" width="26" height="6" rx="3" fill={shirtColor} />
                    </>
                )}
                {variant % 3 === 2 && (
                    <>
                        <path d="M25 32 C24 10, 66 10, 65 32 C61 19, 30 19, 25 32 Z" fill={hairColor} />
                        <circle cx="28" cy="15" r="7" fill={hairColor} />
                    </>
                )}

                {/* Eyes & Smile */}
                <circle cx="38" cy="32" r="2.2" fill="#0f172a" className="char-eye" />
                <circle cx="52" cy="32" r="2.2" fill="#0f172a" className="char-eye" />
                <path
                    d="M39 40 Q45 45 51 40"
                    fill="none"
                    stroke="#0f172a"
                    strokeWidth="2"
                    strokeLinecap="round"
                />
            </svg>
        </div>
    );
}

export default function TicketQueueLobby({
    members = [],
    myUsername = "You",
    movieTitle = "",
    onComplete
}) {
    const [stepIndex, setStepIndex] = useState(0);
    const [exitingGuest, setExitingGuest] = useState(false);

    // Build dynamic cast incorporating real Echo room friends in queue
    const cast = useMemo(() => {
        const otherFriends = members
            .filter((m) => m.username !== myUsername)
            .slice(0, 2);

        const queueList = [
            {
                id: "guest-front",
                name: otherFriends[0]?.username || "Alex",
                shirt: "#e11d48",
                hair: "#1c1917",
                skin: "#e2b499",
                variant: 0,
                popcorn: true
            },
            {
                id: "guest-mid",
                name: otherFriends[1]?.username || "Maya",
                shirt: "#0284c7",
                hair: "#291d19",
                skin: "#c79173",
                variant: 2,
                popcorn: false
            },
            {
                id: "me-char",
                name: myUsername || "You",
                shirt: "#7c3aed",
                hair: "#111827",
                skin: "#f0cfc0",
                variant: 1,
                isMe: true,
                popcorn: true
            }
        ];

        return queueList;
    }, [members, myUsername]);

    useEffect(() => {
        const t1 = setTimeout(() => {
            setExitingGuest(true);
            setStepIndex(1);
        }, 1250);

        const t2 = setTimeout(() => {
            setStepIndex(2);
        }, 2550);

        const t3 = setTimeout(() => {
            setStepIndex(3);
        }, 3750);

        const tDone = setTimeout(() => {
            onComplete?.();
        }, 4900);

        return () => {
            clearTimeout(t1);
            clearTimeout(t2);
            clearTimeout(t3);
            clearTimeout(tDone);
        };
    }, [onComplete]);

    const currentDialog = DIALOGUE_STEPS[stepIndex] || DIALOGUE_STEPS[0];
    const progressPct = Math.min(100, Math.round(((stepIndex + 1) / DIALOGUE_STEPS.length) * 100));

    return (
        <div className="ticket-queue-lobby">
            {/* Marquee Header */}
            <div className="tql-marquee">
                <div className="tql-marquee-bulbs" />
                <div className="tql-marquee-content">
                    <span className="tql-marquee-pill">
                        <FaFilm /> NOW ADMITTING FREE PASSES
                    </span>
                    <h2>ECHO CINEVERSE BOX OFFICE</h2>
                    {movieTitle && (
                        <p className="tql-now-showing">
                            Featured Screening: <strong>{movieTitle}</strong>
                        </p>
                    )}
                </div>
            </div>

            {/* Animated Cinema Lobby Stage */}
            <div className="tql-foyer-stage">
                {/* Sweeping spotlights */}
                <div className="tql-spotlight beam-left" />
                <div className="tql-spotlight beam-right" />

                {/* Neon Door Signage to Hall */}
                <div className="tql-hall-archway">
                    <div className="tql-arch-sign">SCREEN 1 · IMAX 3D →</div>
                    <div className="tql-curtain-glow" />
                </div>

                {/* Box Office Counter Booth (Right-Center) */}
                <div className="tql-booth">
                    <div className="tql-booth-roof">
                        <span>TICKETS · FREE PASS</span>
                    </div>
                    <div className="tql-booth-window">
                        {/* Attendant Character */}
                        <div className="tql-clerk">
                            {currentDialog.clerkLine && (
                                <div className="queue-speech-bubble clerk-bubble">
                                    {currentDialog.clerkLine}
                                </div>
                            )}
                            <svg viewBox="0 0 80 80" className="tql-clerk-svg" aria-hidden="true">
                                <rect x="18" y="42" width="44" height="36" rx="10" fill="#991b1b" />
                                <path d="M40 42 L40 76" stroke="#fde047" strokeWidth="2.5" strokeDasharray="3 3" />
                                <circle cx="40" cy="24" r="15" fill="#e2b49a" />
                                {/* Usher / clerk visor cap */}
                                <path d="M24 20 C25 8, 55 8, 56 20 Z" fill="#1e293b" />
                                <rect x="20" y="18" width="40" height="4.5" rx="2" fill="#f59e0b" />
                                <circle cx="35" cy="24" r="1.8" fill="#0f172a" />
                                <circle cx="45" cy="24" r="1.8" fill="#0f172a" />
                                <path d="M35 30 Q40 34 45 30" fill="none" stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" />
                            </svg>
                        </div>
                        <div className={`tql-ticket-printer ${stepIndex >= 1 ? "printing" : ""}`}>
                            <span>🎟️</span>
                        </div>
                    </div>
                    <div className="tql-booth-counter" />
                </div>

                {/* Animated Characters Moving Through Velvet Rope Line */}
                <div className={`tql-queue-line step-${stepIndex}`}>
                    {/* Character 1 (Walks to hall after getting ticket!) */}
                    <div className={`tql-queue-slot slot-0 ${exitingGuest ? "walked-to-hall" : ""}`}>
                        <CharacterSprite
                            variant={cast[0].variant}
                            shirtColor={cast[0].shirt}
                            hairColor={cast[0].hair}
                            skinColor={cast[0].skin}
                            label={cast[0].name}
                            walking={true}
                            holdingTicket={stepIndex >= 1}
                            holdingPopcorn={cast[0].popcorn}
                            speech={stepIndex === 0 ? currentDialog.patronLine : stepIndex === 1 ? "🎟️ Got our seats!" : ""}
                        />
                    </div>

                    {/* Character 2 */}
                    <div className={`tql-queue-slot slot-1 ${stepIndex >= 2 ? "walked-to-hall" : ""}`}>
                        <CharacterSprite
                            variant={cast[1].variant}
                            shirtColor={cast[1].shirt}
                            hairColor={cast[1].hair}
                            skinColor={cast[1].skin}
                            label={cast[1].name}
                            walking={stepIndex >= 1}
                            holdingTicket={stepIndex >= 2}
                            speech={stepIndex === 1 ? currentDialog.patronLine : ""}
                        />
                    </div>

                    {/* Your Character Stepping Up to Box Office */}
                    <div className="tql-queue-slot slot-2">
                        <CharacterSprite
                            variant={cast[2].variant}
                            shirtColor={cast[2].shirt}
                            hairColor={cast[2].hair}
                            skinColor={cast[2].skin}
                            label={cast[2].name}
                            isMe={true}
                            walking={stepIndex >= 1}
                            holdingTicket={stepIndex >= 3}
                            holdingPopcorn={true}
                            speech={stepIndex >= 2 ? currentDialog.patronLine : ""}
                        />
                    </div>
                </div>

                {/* Velvet Ropes & Brass Stanchions */}
                <div className="tql-velvet-ropes">
                    <div className="tql-post" />
                    <div className="tql-rope" />
                    <div className="tql-post" />
                    <div className="tql-rope" />
                    <div className="tql-post" />
                </div>

                {/* Red Carpet Floor */}
                <div className="tql-red-carpet" />
            </div>

            {/* Footer Progress Bar & Skip */}
            <div className="tql-footer">
                <div className="tql-status-row">
                    <div className="tql-status-left">
                        <FaTicketAlt className="tql-ticket-spin" />
                        <span>{currentDialog.statusText}</span>
                    </div>
                    <span className="tql-queue-pos">
                        {stepIndex < 3 ? `Queue #${3 - stepIndex} → Counter #1` : "🎟️ Your Turn!"}
                    </span>
                </div>

                <div className="tql-progress-track">
                    <div className="tql-progress-fill" style={{ width: `${progressPct}%` }} />
                </div>

                <button
                    type="button"
                    className="tql-skip-btn"
                    onClick={() => onComplete?.()}
                >
                    <span>Step Up to Seat Map Now</span>
                    <FaForward />
                </button>
            </div>
        </div>
    );
}
