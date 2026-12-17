import { useEffect, useMemo } from "react";
import * as THREE from "three";

// One soft, screen-lit silhouette shared by the entire audience.
function silhouette() {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 192;
    const ctx = canvas.getContext("2d");
    const gradient = ctx.createLinearGradient(0, 10, 0, 182);
    gradient.addColorStop(0, "#d5caff");
    gradient.addColorStop(.4, "#9288c8");
    gradient.addColorStop(1, "transparent");
    ctx.fillStyle = gradient;
    ctx.filter = "blur(4px)";
    ctx.beginPath();
    ctx.moveTo(15, 182);
    ctx.lineTo(22, 103);
    ctx.quadraticCurveTo(24, 85, 52, 80);
    ctx.lineTo(52, 70);
    ctx.bezierCurveTo(30, 55, 34, 16, 64, 16);
    ctx.bezierCurveTo(94, 16, 98, 55, 76, 70);
    ctx.lineTo(76, 80);
    ctx.quadraticCurveTo(104, 85, 106, 103);
    ctx.lineTo(113, 182);
    ctx.closePath();
    ctx.fill();
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

export function DimAudience({ seats, claims, mySeatId }) {
    const map = useMemo(silhouette, []);
    useEffect(() => () => map.dispose(), [map]);
    return seats.map(({ id, position3D: [x,y,z] }) => {
        if (id === mySeatId || !claims[id]?.confirmed) return null;
        return (
            <sprite key={id} position={[x, y + .535, z]} scale={[.54, .81, 1]}>
                <spriteMaterial map={map} transparent opacity={.17} depthWrite={false}
                    toneMapped={false} blending={THREE.AdditiveBlending} />
            </sprite>
        );
    });
}
