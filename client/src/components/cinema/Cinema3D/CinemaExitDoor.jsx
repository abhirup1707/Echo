import React, { useMemo } from "react";
import * as THREE from "three";

// Lightweight illuminated green EXIT sign & acoustic auditorium door (no dynamic pointLight stall)
export function CinemaExitDoor({ position = [0, 0, 0], rotation = [0, 0, 0] }) {
    const exitSignTexture = useMemo(() => {
        const canvas = document.createElement("canvas");
        canvas.width = 256;
        canvas.height = 110;
        const ctx = canvas.getContext("2d");
        if (!ctx) return null;

        ctx.fillStyle = "#03412a";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 4;
        ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);

        ctx.fillStyle = "#f0fdf4";
        ctx.font = '900 54px "Inter", "Arial Black", system-ui, sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("EXIT", canvas.width / 2, canvas.height / 2);

        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        return texture;
    }, []);

    const materials = useMemo(
        () => ({
            doorLeaf: new THREE.MeshLambertMaterial({ color: "#141824" }),
            pushBarRed: new THREE.MeshBasicMaterial({ color: "#dc2626" }),
            signHousing: new THREE.MeshLambertMaterial({ color: "#090c12" }),
            thresholdLight: new THREE.MeshBasicMaterial({ color: "#10b981" })
        }),
        []
    );

    const doorWidth = 1.18;
    const doorHeight = 2.4;

    return (
        <group position={position} rotation={rotation}>
            <mesh position={[-0.025, doorHeight / 2, 0]} material={materials.doorLeaf}>
                <boxGeometry args={[0.04, doorHeight, doorWidth]} />
            </mesh>

            <mesh position={[-0.06, 1.05, 0]} material={materials.pushBarRed}>
                <boxGeometry args={[0.03, 0.07, doorWidth - 0.24]} />
            </mesh>

            <group position={[-0.05, doorHeight + 0.26, 0]}>
                <mesh position={[0.015, 0, 0]} material={materials.signHousing}>
                    <boxGeometry args={[0.05, 0.3, 0.65]} />
                </mesh>

                {exitSignTexture && (
                    <mesh position={[-0.012, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
                        <planeGeometry args={[0.62, 0.26]} />
                        <meshBasicMaterial map={exitSignTexture} toneMapped={false} side={THREE.DoubleSide} />
                    </mesh>
                )}
            </group>

            <mesh position={[-0.04, 0.01, 0]} material={materials.thresholdLight}>
                <boxGeometry args={[0.08, 0.02, doorWidth + 0.1]} />
            </mesh>
        </group>
    );
}
