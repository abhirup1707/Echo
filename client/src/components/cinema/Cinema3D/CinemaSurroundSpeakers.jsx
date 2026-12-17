import React, { useMemo } from "react";
import * as THREE from "three";

const CABINET_GEO = new THREE.BoxGeometry(0.42, 0.65, 0.48);
const GRILLE_GEO = new THREE.BoxGeometry(0.03, 0.58, 0.42);
const LED_GEO = new THREE.BoxGeometry(0.02, 0.48, 0.025);

export function CinemaSurroundSpeakers({ isPlaying = true, isMuted = false }) {
    const materials = useMemo(
        () => ({
            cabinet: new THREE.MeshLambertMaterial({ color: "#222834" }),
            grille: new THREE.MeshLambertMaterial({ color: "#384252" }),
            dolbyLed: new THREE.MeshBasicMaterial({ color: "#38bdf8" }),
            dolbyLedMuted: new THREE.MeshBasicMaterial({ color: "#ea580c" })
        }),
        []
    );

    const ledMaterial = !isMuted && isPlaying ? materials.dolbyLed : materials.dolbyLedMuted;
    const wallY = 8.4;
    const leftX = -8.2;
    const rightX = 8.2;
    const zPositions = [-6.5, 0.5, 7.5];

    return (
        <group>
            {zPositions.map((z, idx) => (
                <group
                    key={`l-spk-${idx}`}
                    position={[leftX, wallY, z]}
                    rotation={[0.3, -0.32, 0.1]}
                >
                    <mesh geometry={CABINET_GEO} material={materials.cabinet} />
                    <mesh position={[0.22, 0, 0]} geometry={GRILLE_GEO} material={materials.grille} />
                    <mesh position={[0.245, 0, 0.16]} geometry={LED_GEO} material={ledMaterial} />
                </group>
            ))}

            {zPositions.map((z, idx) => (
                <group
                    key={`r-spk-${idx}`}
                    position={[rightX, wallY, z]}
                    rotation={[0.3, 0.32, -0.1]}
                >
                    <mesh geometry={CABINET_GEO} material={materials.cabinet} />
                    <mesh position={[-0.22, 0, 0]} geometry={GRILLE_GEO} material={materials.grille} />
                    <mesh position={[-0.245, 0, 0.16]} geometry={LED_GEO} material={ledMaterial} />
                </group>
            ))}

            {[-3.6, 3.6].map((x, idx) => (
                <group
                    key={`rear-spk-${idx}`}
                    position={[x, wallY, 16.2]}
                    rotation={[0.35, Math.PI, 0]}
                >
                    <mesh geometry={CABINET_GEO} material={materials.cabinet} />
                    <mesh
                        position={[0, 0, 0.22]}
                        rotation={[0, Math.PI / 2, 0]}
                        geometry={GRILLE_GEO}
                        material={materials.grille}
                    />
                    <mesh
                        position={[0, 0, 0.24]}
                        rotation={[0, Math.PI / 2, 0]}
                        geometry={LED_GEO}
                        material={ledMaterial}
                    />
                </group>
            ))}
        </group>
    );
}
