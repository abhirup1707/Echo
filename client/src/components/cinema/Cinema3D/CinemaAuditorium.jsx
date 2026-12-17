import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { CinemaExitDoor } from "./CinemaExitDoor";
import { calculateSeat3DPosition } from "../../../utils/cinemaSeats";

// Bake the diffuse sconce and cove light into the fabric instead of using
// dozens of dynamic point lights in a mobile WebGL scene.
function surface(draw, repeatX = 1, repeatY = 1) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext("2d");
    draw(ctx);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    texture.anisotropy = 4;
    return texture;
}

function wall(ctx) {
    const light = ctx.createLinearGradient(0,0,0,512);
    ["#cf9fff","#573e78","#241932","#181322","#312239","#100c1b"].forEach((c,i)=>light.addColorStop([0,.025,.12,.55,.75,1][i],c));
    ctx.fillStyle = light;
    ctx.fillRect(0,0,512,512);
    for (let x=0; x<512; x+=64) {
        ctx.fillStyle="#07041099";
        ctx.fillRect(x,0,4,512);
        ctx.fillStyle="#ffffff0f";
        ctx.fillRect(x+4,0,2,512);
    }
    ctx.save();
    ctx.translate(256,245);
    ctx.scale(1,0.87);
    const halo=ctx.createRadialGradient(0,0,4,0,0,211);
    halo.addColorStop(0,"#ffcc89");
    halo.addColorStop(.25,"#ea865c99");
    halo.addColorStop(1,"#a5524000");
    ctx.fillStyle=halo;
    ctx.fillRect(-215,-215,430,430);
    ctx.restore();
    ctx.fillStyle="#180f18";
    ctx.fillRect(229,221,54,48);
    ctx.fillStyle="#ffe2ae";
    ctx.fillRect(234,222,44,2);
    ctx.fillRect(234,266,44,2);
    ctx.fillStyle="#0b0810";
    ctx.fillRect(0,395,512,117);
    ctx.fillStyle="#b47951";
    ctx.fillRect(0,395,512,2);
}

function ceiling(ctx) {
    ctx.fillStyle="#191722";
    ctx.fillRect(0,0,512,512);
    ctx.fillStyle="#0b0a0e";
    for(let i=0;i<512;i+=128) {
        ctx.fillRect(i,0,4,512);
        ctx.fillRect(0,i,512,4);
    }
    const g=ctx.createRadialGradient(192,192,4,192,192,145);
    g.addColorStop(0,"#fff1dc"); g.addColorStop(.05,"#eebb87");
    g.addColorStop(.07,"#18121a"); g.addColorStop(.13,"#d5957244"); g.addColorStop(1,"#bf928000");
    ctx.fillStyle=g;
    ctx.fillRect(0,0,512,512);
}

function curtain(ctx) {
    const g=ctx.createLinearGradient(0,0,512,0);
    ["#190717","#92234a","#621331","#350d28","#190717"].forEach((c,i)=>g.addColorStop(i/4,c));
    ctx.fillStyle=g;
    ctx.fillRect(0,0,512,512);
    const light=ctx.createLinearGradient(0,0,0,512);
    light.addColorStop(0,"#090318aa"); light.addColorStop(.2,"#55002811");
    light.addColorStop(.84,"#1d001f66"); light.addColorStop(1,"#f57c4966");
    ctx.fillStyle=light;ctx.fillRect(0,0,512,512);
}

const steps=Array.from({length:12},(_,i)=>calculateSeat3DPosition(i,"left",0,1).position);
export function CinemaAuditorium() {
    const maps=useMemo(()=>[surface(wall,7),surface(ceiling,4,6),surface(curtain,68)],[]);
    useEffect(()=>()=>maps.forEach(texture=>texture.dispose()),[maps]);
    return <group>
        <mesh position={[0,-.1,3]}><boxGeometry args={[18,.2,30]}/><meshBasicMaterial color="#130e19"/></mesh>
        <mesh position={[0,10.5,3]} rotation={[Math.PI/2,0,0]}>
            <planeGeometry args={[18,30]}/><meshBasicMaterial map={maps[1]}/>
        </mesh>
        <mesh position={[0,5.25,-10.92]}>
            <planeGeometry args={[18,10.5]}/><meshBasicMaterial map={maps[2]}/>
        </mesh>
        <mesh position={[0,5.25,17]} rotation={[0,Math.PI,0]}>
            <planeGeometry args={[18,10.5]}/><meshBasicMaterial map={maps[0]}/>
        </mesh>
        <mesh position={[0,6.85,16.88]}>
            <boxGeometry args={[3,.82,.18]}/><meshBasicMaterial color="#060407"/>
        </mesh>
        <mesh position={[0,6.85,16.75]}><sphereGeometry args={[.09,12,8]}/><meshBasicMaterial color="#e6edff"/></mesh>
        {[-1,1].map(side=><group key={side}>
            <mesh position={[8.55*side,5.25,3]} rotation={[0,-side*Math.PI/2,0]}>
                <planeGeometry args={[28,10.5]}/><meshBasicMaterial map={maps[0]}/>
            </mesh>
            <mesh position={[side*8.28,10.25,3]}>
                <boxGeometry args={[.55,.35,28]}/><meshBasicMaterial color="#181222"/>
            </mesh>
            <mesh position={[side*8.06,10.07,3]}>
                <boxGeometry args={[.05,.03,28]}/><meshBasicMaterial color="#dab8ff"/>
            </mesh>
        </group>)}
        <CinemaExitDoor position={[8.36,0,-7.8]}/>
        <mesh position={[0,.35,-9.55]}><boxGeometry args={[17.2,.7,2.6]}/><meshBasicMaterial color="#211521"/></mesh>
        <mesh position={[0,.66,-8.23]}><boxGeometry args={[16.6,.025,.04]}/><meshBasicMaterial color="#f9b77e"/></mesh>
        {steps.map(([,y,z],i)=>{
            const depth=(steps[i+1]?.[2] || 16.9)-z;
            return <group key={i} position={[0,y,z-.58]}>
                <mesh position={[0,-y/2,depth/2]}>
                    <boxGeometry args={[17,y,depth]}/><meshBasicMaterial color={i%2?"#211827":"#241927"}/>
                </mesh>
                <mesh position={[0,.006,depth/2]}>
                    <boxGeometry args={[1.16,.01,depth]}/><meshBasicMaterial color="#482233"/>
                </mesh>
                <mesh position={[0,.014,.04]}>
                    <boxGeometry args={[1.06,.018,.034]}/><meshBasicMaterial color="#ffbd79"/>
                </mesh>
            </group>;
        })}
    </group>;
}
