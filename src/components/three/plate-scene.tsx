"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

type Progress = { current: number };

function Steam({ progress }: { progress: Progress }) {
  const ref = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const arr = new Float32Array(150 * 3);
    let seed = 42; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 150; i++) {
      const a = rand() * Math.PI * 2, r = rand() * 1.15;
      arr[i * 3] = Math.cos(a) * r; arr[i * 3 + 1] = rand() * 2.6; arr[i * 3 + 2] = Math.sin(a) * r;
    }
    return arr;
  }, []);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.position.y = 0.35 + ((clock.elapsedTime * 0.12) % 0.7);
    ref.current.rotation.y = clock.elapsedTime * 0.05;
    // Steam settles as the camera pulls away.
    (ref.current.material as THREE.PointsMaterial).opacity = 0.22 * (1 - progress.current * 0.65);
  });
  return (
    <points ref={ref}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
      <pointsMaterial color="#e8ddc4" size={0.026} transparent opacity={0.22} depthWrite={false} />
    </points>
  );
}

function Dish({ progress }: { progress: Progress }) {
  const group = useRef<THREE.Group>(null);
  const { viewport } = useThree();
  const narrow = viewport.aspect < 1;
  useFrame(({ clock, pointer }) => {
    if (!group.current) return;
    const t = progress.current;
    group.current.rotation.y = clock.elapsedTime * 0.08 * (1 - t * 0.7) + t * Math.PI * 0.45 + pointer.x * 0.12 * (1 - t);
    group.current.position.y = -0.55 + Math.sin(clock.elapsedTime * 0.7) * 0.045 * (1 - t) - t * 0.18;
    group.current.position.x = (narrow ? 0.25 : 0.9) - t * (narrow ? 0.25 : 0.55);
    const sc = narrow ? 0.72 : 1; group.current.scale.setScalar(sc);
  });
  return (
    <group ref={group} position={[0.9, -0.55, 0]} rotation={[0.32, 0, 0]}>
      {/* table + plate */}
      <mesh position={[0, -0.34, 0]}><cylinderGeometry args={[2.65, 2.8, 0.16, 72]} /><meshStandardMaterial color="#23261f" roughness={0.55} metalness={0.1} /></mesh>
      <mesh><cylinderGeometry args={[1.85, 1.45, 0.14, 72]} /><meshStandardMaterial color="#f2ead8" roughness={0.28} /></mesh>
      <mesh position={[0, 0.085, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.62, 0.028, 16, 96]} /><meshStandardMaterial color="#b69a65" roughness={0.25} metalness={0.85} /></mesh>
      <mesh position={[0, 0.09, 0]}><cylinderGeometry args={[1.42, 1.42, 0.035, 72]} /><meshStandardMaterial color="#e9dfca" roughness={0.4} /></mesh>
      {/* sauce swoosh */}
      <mesh position={[-0.15, 0.13, 0.1]} rotation={[Math.PI / 2, 0, 0.6]}><torusGeometry args={[0.95, 0.075, 14, 72, Math.PI * 1.25]} /><meshStandardMaterial color="#6d3b22" roughness={0.35} /></mesh>
      {/* sculptural plated forms */}
      <mesh position={[0.05, 0.42, -0.08]} scale={[1.15, 0.52, 0.82]}><sphereGeometry args={[0.78, 48, 32]} /><meshStandardMaterial color="#8a4b2a" roughness={0.42} /></mesh>
      <mesh position={[0.02, 0.68, -0.1]} scale={[0.95, 0.28, 0.62]}><sphereGeometry args={[0.72, 48, 32]} /><meshStandardMaterial color="#c47a45" roughness={0.38} /></mesh>
      {[[-0.78, 0.28, 0.42, "#d8c690"], [0.82, 0.26, 0.38, "#a9b17e"], [0.62, 0.24, -0.62, "#e3d3a8"], [-0.62, 0.24, -0.55, "#77875c"]].map(([x, y, z, c], i) => (
        <mesh key={i} position={[x as number, y as number, z as number]} scale={[1, 0.62, 1]}><sphereGeometry args={[0.3, 32, 24]} /><meshStandardMaterial color={c as string} roughness={0.5} /></mesh>
      ))}
      {Array.from({ length: 9 }).map((_, i) => {
        const a = (i / 9) * Math.PI * 2;
        return <mesh key={i} position={[Math.cos(a) * 0.55, 0.82 + (i % 3) * 0.05, Math.sin(a) * 0.4]} rotation={[0.7, a, 0.4]}><coneGeometry args={[0.055, 0.34, 8]} /><meshStandardMaterial color="#4c6b3c" roughness={0.6} /></mesh>;
      })}
      <mesh position={[0.28, 0.92, 0.08]} rotation={[0.4, 0.3, 0.8]}><planeGeometry args={[0.34, 0.2]} /><meshStandardMaterial color="#d9bc7a" metalness={0.9} roughness={0.22} side={THREE.DoubleSide} /></mesh>
      <Steam progress={progress} />
    </group>
  );
}

function Rig({ progress }: { progress: Progress }) {
  const { camera } = useThree();
  useFrame(({ pointer }) => {
    const t = progress.current;
    // Pull away from the dining table: dolly out, rise, tilt down so the
    // table, arch and room reveal as the philosophy panel rises.
    const target = new THREE.Vector3(
      pointer.x * 0.55 * (1 - t),
      1.15 + pointer.y * 0.3 * (1 - t) + t * 1.05,
      7.4 + t * 3.1,
    );
    camera.position.lerp(target, 0.045);
    camera.lookAt(0.35 - t * 0.35, 0.05 - t * 0.3, 0);
  });
  return null;
}

export default function PlateScene({ progress }: { progress: Progress }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(true);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { threshold: 0.02 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={wrap} className="h-full w-full">
    <Canvas frameloop={active ? "always" : "never"} dpr={[1, 1.5]} camera={{ position: [0, 1.15, 7.4], fov: 42 }} gl={{ antialias: true, alpha: true }} style={{ background: "transparent" }}>
      <fog attach="fog" args={["#191a18", 8, 15]} />
      <ambientLight intensity={0.55} />
      <spotLight position={[4, 6, 5]} angle={0.5} penumbra={1} intensity={180} color="#ffe3b3" />
      <pointLight position={[-5, 2, 3]} intensity={26} color="#b69a65" />
      <pointLight position={[0, 1, -4]} intensity={18} color="#5d6f52" />
      {/* editorial arch behind the plate */}
      <mesh position={[1.0, 0.55, -2.4]}><torusGeometry args={[2.75, 0.035, 12, 96, Math.PI]} /><meshStandardMaterial color="#b69a65" metalness={0.8} roughness={0.3} /></mesh>
      <mesh position={[1.0, 0.55, -2.55]}><circleGeometry args={[2.72, 64]} /><meshStandardMaterial color="#242a22" roughness={0.9} /></mesh>
      <Dish progress={progress} />
      <ContactShadows position={[0.6, -1.25, 0]} opacity={0.55} scale={11} blur={2.6} far={3} color="#000000" />
      <Rig progress={progress} />
    </Canvas>
    </div>
  );
}
