import React, { useMemo, useEffect, useContext } from "react";
import { VoiceContext } from "../../../context/VoiceContext";
import * as THREE from "three";

function hashSeatId(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = (hash << 5) - hash + str.charCodeAt(i);
        hash |= 0;
    }
    return Math.abs(hash);
}

const WARDROBE_PALETTE = [
    "#1e2530", "#2a1c22", "#1b2720", "#2a2622",
    "#222634", "#2c1e1e", "#19232c", "#2c2833"
];
const SKIN_PALETTE = ["#f0cfc0", "#e2b499", "#c79173", "#9d6849", "#744830"];
const HAIR_PALETTE = ["#121214", "#241d19", "#38291f", "#4a3729"];

// Shared low-poly geometries (allocated ONCE across the entire cinema)
const TORSO_GEO = new THREE.CapsuleGeometry(.138,.16,3,10).scale(1.15,1,.71);
const ARM_GEO = new THREE.CapsuleGeometry(.044,.17,3,8);
const LEGS_GEO = new THREE.BoxGeometry(0.3, 0.14, 0.28);
const HEAD_GEO = new THREE.SphereGeometry(0.11, 10, 8);
const HAIR_GEO = new THREE.SphereGeometry(0.118, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.56);

const sharedMaterials = {
    skin: SKIN_PALETTE.map((c) => new THREE.MeshLambertMaterial({ color: c })),
    wardrobe: WARDROBE_PALETTE.map((c) => new THREE.MeshLambertMaterial({ color: c })),
    hair: HAIR_PALETTE.map((c) => new THREE.MeshLambertMaterial({ color: c })),
    friendOutfit: new THREE.MeshLambertMaterial({ color: "#7c3aed" }),
    pants: new THREE.MeshLambertMaterial({ color: "#14171f" })
};

function drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

export function AudienceMember3D({ seatId, friendUsername = "", peerId }) {
    const voice = useContext(VoiceContext);
    const speaking = Boolean(peerId && voice?.speakingUsers[peerId]);
    const seed = useMemo(() => hashSeatId(seatId + friendUsername), [seatId, friendUsername]);

    const skinMat = sharedMaterials.skin[seed % sharedMaterials.skin.length];
    const wardrobeMat = friendUsername
        ? sharedMaterials.friendOutfit
        : sharedMaterials.wardrobe[seed % sharedMaterials.wardrobe.length];
    const hairMat = sharedMaterials.hair[(seed >> 2) % sharedMaterials.hair.length];
    const heightScale = friendUsername ? 1.0 : 0.94 + ((seed % 10) * 0.012);

    const friendBadgeTexture = useMemo(() => {
        if (!friendUsername) return null;
        const canvas = document.createElement("canvas");
        canvas.width = 256;
        canvas.height = 68;
        const ctx = canvas.getContext("2d");
        if (!ctx) return null;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawRoundRect(ctx, 8, 8, 240, 52, 24);
        ctx.fillStyle = "rgba(109, 40, 217, 0.92)";
        ctx.fill();
        ctx.strokeStyle = "rgba(196, 181, 253, 0.9)";
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.font = "700 22px system-ui, -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const label =
            friendUsername.length > 13 ? `${friendUsername.slice(0, 12)}...` : friendUsername;
        ctx.fillText(seatId + "  ·  " + label, canvas.width / 2, canvas.height / 2 + 1, 208);

        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }, [friendUsername, seatId]);
    useEffect(()=>()=>friendBadgeTexture?.dispose(),[friendBadgeTexture]);

    return (
        <group scale={[1, heightScale, 1]}>
            {friendBadgeTexture && (
                <sprite position={[0, 1.08, 0]} scale={[.47,.125,1]}>
                    <spriteMaterial map={friendBadgeTexture} color={speaking ? "#84ffd9" : "white"} transparent depthTest={true} />
                </sprite>
            )}

            {speaking && <mesh position={[0,.95,0]}>
                <sphereGeometry args={[.032,10,8]}/><meshBasicMaterial color="#62ffc0"/>
            </mesh>}
            {[-1,1].map(side=><group key={side}>
                <mesh position={[side*.16,.49,-.015]} rotation={[-.24,0,side*.12]} geometry={ARM_GEO} material={wardrobeMat}/>
                <mesh position={[side*.16,.394,-.12]} rotation={[1.45,0,0]} geometry={ARM_GEO} material={skinMat}/>
                <mesh position={[side*.08,.15,-.25]} geometry={ARM_GEO} material={sharedMaterials.pants}/>
                <mesh position={[side*.046,.767,-.1]}>
                    <sphereGeometry args={[.011,6,5]}/><meshBasicMaterial color="#23131e"/>
                </mesh>
            </group>)}
            <mesh position={[0, 0.21, -0.1]} geometry={LEGS_GEO} material={sharedMaterials.pants} />
            <mesh position={[0, 0.46, 0.03]} geometry={TORSO_GEO} material={wardrobeMat} />
            <mesh position={[0, 0.76, 0.0]} geometry={HEAD_GEO} material={skinMat} />
            <mesh position={[0, 0.78, 0.01]} geometry={HAIR_GEO} material={hairMat} />
        </group>
    );
}
