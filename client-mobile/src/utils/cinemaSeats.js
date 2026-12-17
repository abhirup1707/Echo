// 12-Row Authentic CineVerse 3D Cinema Seating Configuration (Free Session Pass)
export const CINEMA_SEAT_CONFIG = [
    // SECTION 1: Dress Circle (Rows A-D, nearest to screen)
    {
        row: "A",
        section: "Dress Circle",
        tier: "standard",
        leftSeats: [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21],
        rightSeats: [22, 23, 24, 25, 26, 27, 28, 29]
    },
    {
        row: "B",
        section: "Dress Circle",
        tier: "standard",
        leftSeats: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19],
        rightSeats: [20, 21, 22, 23, 24, 25, 26]
    },
    {
        row: "C",
        section: "Dress Circle",
        tier: "standard",
        leftSeats: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19],
        rightSeats: [20, 21, 22, 23, 24, 25, 26]
    },
    {
        row: "D",
        section: "Dress Circle",
        tier: "standard",
        leftSeats: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19],
        rightSeats: [20, 21, 22, 23, 24, 25, 26]
    },

    // SECTION 2: Premium (Rows E-I, center audio-visual sweet spot)
    {
        row: "E",
        section: "Premium",
        tier: "premium",
        leftSeats: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
        rightSeats: [17, 18, 19]
    },
    {
        row: "F",
        section: "Premium",
        tier: "premium",
        leftSeats: [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18],
        rightSeats: [19, 20, 21]
    },
    {
        row: "G",
        section: "Premium",
        tier: "premium",
        leftSeats: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
        rightSeats: [21, 22, 23, 24, 25, 26, 27]
    },
    {
        row: "H",
        section: "Premium",
        tier: "premium",
        leftSeats: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21],
        rightSeats: [22, 23, 24, 25, 26, 27, 28]
    },
    {
        row: "I",
        section: "Premium",
        tier: "premium",
        leftSeats: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19],
        rightSeats: [20, 21, 22, 23, 24, 25]
    },

    // SECTION 3: Balcony (Rows J-L, elevated top rear tier)
    {
        row: "J",
        section: "Balcony",
        tier: "recliner",
        leftSeats: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21],
        rightSeats: [22, 23, 24, 25, 26, 27, 28]
    },
    {
        row: "K",
        section: "Balcony",
        tier: "recliner",
        leftSeats: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21],
        rightSeats: [22, 23, 24, 25, 26, 27, 28]
    },
    {
        row: "L",
        section: "Balcony",
        tier: "recliner",
        leftSeats: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21],
        rightSeats: [22, 23, 24, 25, 26, 27, 28]
    }
];

export const BEST_SWEET_SPOT_SEATS = new Set([
    "H16", "H17", "H18", "H22",
    "G16", "G17", "G18", "G21",
    "F14", "F15", "F16",
    "I15", "I16", "I17",
    "J16", "J17", "J18", "J22",
    "K16", "K17"
]);

export function getSeatRating(seatId = "H17") {
    const row = seatId.charAt(0);
    const col = parseInt(seatId.slice(1), 10);

    if ((row === "H" || row === "G") && (col === 16 || col === 17)) {
        return {
            score: 100,
            badge: "Dolby Sweet Spot",
            category: "sweetspot",
            description: "Reference 38° optical center & balanced Dolby Atmos audio axis"
        };
    }

    if (row === "H" || row === "G") {
        if ((col >= 14 && col <= 19) || (col >= 20 && col <= 23)) {
            return {
                score: 97,
                badge: "Prime Center",
                category: "sweetspot",
                description: "Optimal eye-level screen horizon and stereo staging"
            };
        }
    }

    if (row === "J" || row === "K" || row === "L") {
        if (col >= 15 && col <= 23) {
            return {
                score: 95,
                badge: "VIP Balcony",
                category: "balcony",
                description: "Elevated panoramic horizon with ultra-wide recliner luxury"
            };
        }
        return {
            score: 91,
            badge: "Balcony Recliner",
            category: "balcony",
            description: "Spacious elevated rear seating"
        };
    }

    if (row === "F" || row === "E" || row === "I") {
        if (col >= 13 && col <= 21) {
            return {
                score: 94,
                badge: "Prime View",
                category: "premium",
                description: "Great immersion with full cinematic field-of-view"
            };
        }
        return {
            score: 89,
            badge: "Premium Tier",
            category: "premium",
            description: "Comfortable mid-auditorium perspective"
        };
    }

    if (row === "D" || row === "C") {
        if (col >= 14 && col <= 22) {
            return {
                score: 88,
                badge: "Front IMAX Action",
                category: "standard",
                description: "Large-scale immersion filling peripheral vision"
            };
        }
    }

    return {
        score: 83,
        badge: "Standard View",
        category: "standard",
        description: "Good clear sightline to the curved cinema screen"
    };
}

export function calculateSeat3DPosition(rowIndex, side, seatIndexInSide, totalInSide) {
    let rowZ;
    let rowY;

    if (rowIndex < 4) {
        rowZ = -4.0 + rowIndex * 1.35;
        rowY = 0.35 + rowIndex * 0.32;
    } else if (rowIndex < 9) {
        const premierIndex = rowIndex - 4;
        rowZ = 1.9 + premierIndex * 1.38;
        rowY = 1.85 + premierIndex * 0.35;
    } else {
        const balconyIndex = rowIndex - 9;
        rowZ = 9.2 + balconyIndex * 1.42;
        rowY = 3.8 + balconyIndex * 0.42;
    }

    const aisleHalfWidth = 0.58;
    const seatWidth = 0.49;

    let x;
    if (side === "left") {
        const indexFromAisle = totalInSide - 1 - seatIndexInSide;
        x = -aisleHalfWidth - (indexFromAisle + 0.5) * seatWidth;
    } else {
        const indexFromAisle = seatIndexInSide;
        x = aisleHalfWidth + (indexFromAisle + 0.5) * seatWidth;
    }

    const normX = x / 7.5;
    const arcOffset = Math.pow(normX, 2) * 0.32;
    const z = rowZ + arcOffset;
    const rotationY = -normX * 0.05;

    return {
        position: [x, rowY, z],
        rotationY
    };
}

export function getRankedSeatIds() {
    const allSeatScores = [];
    const rowWeights = {
        H: 100,
        G: 97,
        I: 94,
        F: 91,
        J: 89,
        K: 87,
        E: 83,
        L: 80,
        D: 72,
        C: 62,
        B: 50,
        A: 38
    };

    CINEMA_SEAT_CONFIG.forEach((rowConfig) => {
        const { row, leftSeats, rightSeats } = rowConfig;
        const baseRowScore = rowWeights[row] || 70;

        leftSeats.forEach((seatNum, idx) => {
            const distFromAisle = leftSeats.length - 1 - idx;
            const centralityScore = Math.max(0, 35 - distFromAisle * 2.8);
            const pairOffset = idx % 2 === 0 ? 0.8 : -0.8;
            allSeatScores.push({
                id: `${row}${seatNum}`,
                score: baseRowScore + centralityScore + pairOffset
            });
        });

        rightSeats.forEach((seatNum, idx) => {
            const distFromAisle = idx;
            const centralityScore = Math.max(0, 35 - distFromAisle * 2.8);
            const pairOffset = idx % 2 === 0 ? 0.8 : -0.8;
            allSeatScores.push({
                id: `${row}${seatNum}`,
                score: baseRowScore + centralityScore + pairOffset
            });
        });
    });

    return allSeatScores.sort((a, b) => b.score - a.score).map((s) => s.id);
}

export function generateBaseSeats() {
    const seats = [];

    CINEMA_SEAT_CONFIG.forEach((rowConfig, rowIndex) => {
        const { row, section, tier, leftSeats, rightSeats } = rowConfig;

        leftSeats.forEach((seatNum, idx) => {
            const id = `${row}${seatNum}`;
            const { position, rotationY } = calculateSeat3DPosition(
                rowIndex,
                "left",
                idx,
                leftSeats.length
            );
            seats.push({
                id,
                row,
                col: seatNum,
                section,
                rowIndex,
                colIndex: idx,
                tier,
                position3D: position,
                rotationY
            });
        });

        rightSeats.forEach((seatNum, idx) => {
            const id = `${row}${seatNum}`;
            const { position, rotationY } = calculateSeat3DPosition(
                rowIndex,
                "right",
                idx,
                rightSeats.length
            );
            seats.push({
                id,
                row,
                col: seatNum,
                section,
                rowIndex,
                colIndex: idx + leftSeats.length,
                tier,
                position3D: position,
                rotationY
            });
        });
    });

    return seats;
}

/**
 * Computes set of ambient NPC occupied seat IDs given crowd percentage,
 * strictly avoiding seats claimed by friends or actively previewed by user.
 */
export function computeNpcOccupiedSeats(densityPercentage = 25, protectedSeatIds = new Set()) {
    const clamped = Math.max(0, Math.min(85, densityPercentage));
    if (clamped === 0) return new Set();

    const rankedIds = getRankedSeatIds();
    const targetCount = Math.round((clamped / 100) * rankedIds.length);
    const occupied = new Set();

    for (const id of rankedIds) {
        if (occupied.size >= targetCount) break;
        if (protectedSeatIds.has(id)) continue;
        occupied.add(id);
    }

    return occupied;
}

export function getSeatCameraView(seatId = "H17") {
    const rowLetter = seatId.charAt(0);
    const rowConfigIndex = CINEMA_SEAT_CONFIG.findIndex((r) => r.row === rowLetter);

    if (rowConfigIndex === -1) {
        return getSeatCameraView("H17");
    }

    const rowConfig = CINEMA_SEAT_CONFIG[rowConfigIndex];
    const seatNum = parseInt(seatId.slice(1), 10);

    let side = "left";
    let seatIndex = rowConfig.leftSeats.indexOf(seatNum);
    let totalInSide = rowConfig.leftSeats.length;

    if (seatIndex === -1) {
        side = "right";
        seatIndex = rowConfig.rightSeats.indexOf(seatNum);
        totalInSide = rowConfig.rightSeats.length;
    }

    if (seatIndex === -1) seatIndex = 0;

    const { position } = calculateSeat3DPosition(
        rowConfigIndex,
        side,
        seatIndex,
        totalInSide
    );

    const eyeX = Math.max(-7.4, Math.min(7.4, position[0]));
    const eyeY = position[1] + 0.88;
    const eyeZ = position[2] - 0.05;

    const targetX = 0;
    const targetY = 4.45;
    const targetZ = -10.7;

    const fov = 54 + (11 - rowConfigIndex) * 1.1;

    return {
        cameraPosition: [eyeX, eyeY, eyeZ],
        targetPosition: [targetX, targetY, targetZ],
        fov
    };
}

export const CAMERA_PRESETS = {
    theatre: {
        cameraPosition: [0, 8.8, 15.2],
        targetPosition: [0, 3.2, -2.5],
        fov: 62
    },
    side: {
        cameraPosition: [7.5, 5.8, 7.8],
        targetPosition: [-1.0, 4.1, -8.5],
        fov: 58
    },
    focus: {
        cameraPosition: [0, 4.45, -1.6],
        targetPosition: [0, 4.55, -10.7],
        fov: 52
    }
};
