import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { BEST_SWEET_SPOT_SEATS } from "../../../utils/cinemaSeats";
import { AudienceMember3D } from "./AudienceMember3D";

// Shared geometries for ALL 230+ cinema chairs (renders in just 4 InstancedMesh draw calls!)
const CUSHION_GEO = new RoundedBoxGeometry(.414,.135,.44,1,.045);
const BACKREST_GEO = mergeGeometries([
    new RoundedBoxGeometry(.435,.595,.124,2,.058),
    new RoundedBoxGeometry(.404,.173,.158,2,.064).translate(0,.211,-.003),
    new RoundedBoxGeometry(.372,.34,.06,1,.028).translate(0,-.054,-.063)
]).scale(1, .74, 1).translate(0, -.077, 0); // Keep the bottom aligned with the cushion.
const PEDESTAL_GEO = new THREE.BoxGeometry(0.14, 0.2, 0.14);
const ARMREST_GEO = mergeGeometries([-1,1].flatMap(side => [
    new RoundedBoxGeometry(.069,.083,.391,1,.027).translate(.223*side,0,0),
    new RoundedBoxGeometry(.045,.21,.23,1,.018).translate(.223*side,-.12,0)
]));

const COLOR_AVAILABLE = new THREE.Color("#8b1632");
const COLOR_MINE = new THREE.Color("#e50914");
const COLOR_VIEWING = new THREE.Color("#0284c7");
const COLOR_FRIEND = new THREE.Color("#7c3aed");
const COLOR_SWEETSPOT = new THREE.Color("#d97706");
const COLOR_BOOKED = new THREE.Color("#232734");

export function CinemaSeats3D({
    seats = [],
    seatClaims = {},
    npcOccupiedSeats = new Set(),
    mySeatId = "",
    myUsername = "",
    activeViewingSeatId = "H17",
    viewMode = "seat",
    interactionMode = "select",
    bestSeatsFilter = "all",
    isAudienceVisible = true,
    onSeatSelect,
    onSeatPreview
}) {
    const cushionRef = useRef(null);
    const backrestRef = useRef(null);
    const pedestalRef = useRef(null);
    const armrestRef = useRef(null);

    const materials = useMemo(
        () => ({
            // Base white so InstancedMesh per-instance colors render at full fidelity
            instancedVelvet: new THREE.MeshPhongMaterial({color:"#ffffff", specular:"#524355", shininess:16}),
            darkFrame: new THREE.MeshLambertMaterial({ color: "#271c2c" })
        }),
        []
    );

    const seatCount = seats.length;

    // Position pedestal + armrest instanced matrices once when `seats` changes
    useLayoutEffect(() => {
        if (!seatCount) return;
        const dummy = new THREE.Object3D();

        seats.forEach((seat, idx) => {
            const [x, y, z] = seat.position3D;

            // Pedestal
            if (pedestalRef.current) {
                dummy.position.set(x, y + 0.1, z);
                dummy.rotation.set(0, seat.rotationY, 0);
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                pedestalRef.current.setMatrixAt(idx, dummy.matrix);
            }

            // Armrests bar
            if (armrestRef.current) {
                dummy.position.set(x, y + 0.34, z - 0.04);
                dummy.rotation.set(0, seat.rotationY, 0);
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                armrestRef.current.setMatrixAt(idx, dummy.matrix);
            }

            // Cushion
            if (cushionRef.current) {
                const offset = new THREE.Vector3(0, 0.2, -0.08).applyAxisAngle(
                    new THREE.Vector3(0, 1, 0),
                    seat.rotationY
                );
                dummy.position.set(x + offset.x, y + offset.y, z + offset.z);
                dummy.rotation.set(-0.05, seat.rotationY, 0);
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                cushionRef.current.setMatrixAt(idx, dummy.matrix);
            }
        });

        if (pedestalRef.current) pedestalRef.current.instanceMatrix.needsUpdate = true;
        if (armrestRef.current) armrestRef.current.instanceMatrix.needsUpdate = true;
        if (cushionRef.current) cushionRef.current.instanceMatrix.needsUpdate = true;
    }, [seats, seatCount]);

    // Update backrest visibility (hide active camera seat headrest in "seat" mode) & per-seat highlight colors
    useEffect(() => {
        if (!seatCount) return;
        const dummy = new THREE.Object3D();
        const upAxis = new THREE.Vector3(0, 1, 0);

        seats.forEach((seat, idx) => {
            const claim = seatClaims[seat.id];
            const isMine = mySeatId === seat.id;
            const isFriend = Boolean(claim && seat.id !== mySeatId);
            const isNpcBooked = !isMine && !isFriend && npcOccupiedSeats.has(seat.id);
            const isViewing = activeViewingSeatId === seat.id;
            const isSweetSpot = BEST_SWEET_SPOT_SEATS.has(seat.id);
            const shouldHighlightSweetSpot =
                bestSeatsFilter === "sweetspot" && isSweetSpot && !isFriend && !isNpcBooked;

            const isCameraSeatInSeatView = isViewing && viewMode === "seat";

            let color = COLOR_AVAILABLE;
            if (isMine) color = COLOR_MINE;
            else if (isViewing) color = COLOR_VIEWING;
            else if (isFriend) color = COLOR_FRIEND;
            else if (shouldHighlightSweetSpot) color = COLOR_SWEETSPOT;
            else if (isNpcBooked) color = COLOR_BOOKED;

            if (cushionRef.current) {
                cushionRef.current.setColorAt(idx, color);
            }
            if (backrestRef.current) {
                const [x, y, z] = seat.position3D;
                const offset = new THREE.Vector3(0, 0.50, 0.16).applyAxisAngle(
                    upAxis,
                    seat.rotationY
                );
                dummy.position.set(x + offset.x, y + offset.y, z + offset.z);
                dummy.rotation.set(0.08, seat.rotationY, 0);
                dummy.scale.set(
                    isCameraSeatInSeatView ? 0 : 1,
                    isCameraSeatInSeatView ? 0 : 1,
                    isCameraSeatInSeatView ? 0 : 1
                );
                dummy.updateMatrix();
                backrestRef.current.setMatrixAt(idx, dummy.matrix);
                backrestRef.current.setColorAt(idx, color);
            }
        });

        if (cushionRef.current?.instanceColor) {
            cushionRef.current.instanceColor.needsUpdate = true;
        }
        if (backrestRef.current) {
            backrestRef.current.instanceMatrix.needsUpdate = true;
            if (backrestRef.current.instanceColor) {
                backrestRef.current.instanceColor.needsUpdate = true;
            }
        }
    }, [
        seats,
        seatCount,
        seatClaims,
        npcOccupiedSeats,
        mySeatId,
        myUsername,
        activeViewingSeatId,
        bestSeatsFilter,
        viewMode
    ]);

    function handleInstancedClick(e) {
        e.stopPropagation();
        const idx = e.instanceId;
        if (idx === undefined || idx === null || !seats[idx]) return;
        const seat = seats[idx];
        const claim = seatClaims[seat.id];
        const isTakenByFriend = Boolean(claim && seat.id !== mySeatId);
        const isNpcBooked =
            !(mySeatId === seat.id) &&
            !isTakenByFriend &&
            npcOccupiedSeats.has(seat.id);

        if (interactionMode === "preview" || isTakenByFriend) {
            onSeatPreview?.(seat.id);
            return;
        }

        onSeatPreview?.(seat.id);
        if (!isNpcBooked) {
            onSeatSelect?.(seat.id);
        }
    }

    // Collect rendered audience patrons cleanly (friends + capped lightweight crowd up to 24 max)
    const renderedPatrons = useMemo(() => {
        const friends = [];
        const npcs = [];

        for (const seat of seats) {
            const isViewing = activeViewingSeatId === seat.id;
            if (isViewing && viewMode === "seat") continue;

            const claim = seatClaims[seat.id];
            const isMine = mySeatId === seat.id;
            const isFriend = Boolean(claim && seat.id !== mySeatId);

            if (isFriend || (isMine && claim?.confirmed)) {
                friends.push({ seat, username: claim.username });
            } else if (!isMine && isAudienceVisible && npcOccupiedSeats.has(seat.id)) {
                if (npcs.length < 24) {
                    npcs.push({ seat, username: "" });
                }
            }
        }

        return [...friends, ...npcs];
    }, [seats, seatClaims, npcOccupiedSeats, mySeatId, myUsername, activeViewingSeatId, viewMode, isAudienceVisible]);

    return (
        <group>
            {/* 4 InstancedMesh calls render all 230+ cinema chairs instantaneously */}
            <instancedMesh
                ref={cushionRef}
                args={[CUSHION_GEO, materials.instancedVelvet, seatCount]}
                onClick={handleInstancedClick}
                frustumCulled={false}
            />
            <instancedMesh
                ref={backrestRef}
                args={[BACKREST_GEO, materials.instancedVelvet, seatCount]}
                onClick={handleInstancedClick}
                frustumCulled={false}
            />
            <instancedMesh
                ref={pedestalRef}
                args={[PEDESTAL_GEO, materials.darkFrame, seatCount]}
                frustumCulled={false}
            />
            <instancedMesh
                ref={armrestRef}
                args={[ARMREST_GEO, materials.darkFrame, seatCount]}
                frustumCulled={false}
            />

            {/* Seated Friends + Lightweight Capped NPC Patrons */}
            {renderedPatrons.map(({ seat, username }) => (
                <group
                    key={`patron-${seat.id}-${username || "npc"}`}
                    position={seat.position3D}
                    rotation={[0, seat.rotationY, 0]}
                >
                    <AudienceMember3D seatId={seat.id} friendUsername={username} peerId={seatClaims[seat.id]?.socketId} />
                </group>
            ))}
        </group>
    );
}
