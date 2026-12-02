"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";

function tokenColor(name: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return new THREE.Color(`rgb(${r},${g},${b})`);
}

function Helix({
  onReady,
  mobile,
  horizontal,
}: {
  onReady: () => void;
  mobile: boolean;
  horizontal: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const nodes = useRef<THREE.InstancedMesh>(null);
  const rungs = useRef<THREE.InstancedMesh>(null);
  const palette = useMemo(
    () => ({
      strand: tokenColor("--scene-strand"),
      node: tokenColor("--scene-node"),
      rung: tokenColor("--scene-rung"),
      key: tokenColor("--scene-key"),
      fill: tokenColor("--scene-fill"),
    }),
    [],
  );
  const count = mobile ? 64 : 100;
  const rungCount = mobile ? 32 : 50;
  const curves = useMemo(
    () =>
      [0, Math.PI].map((phase) => {
        const points = Array.from({ length: 181 }, (_, i) => {
          const y = (i / 180 - 0.5) * 15;
          const angle = y * 1.12 + phase;
          return new THREE.Vector3(
            Math.cos(angle) * 1.12,
            y,
            Math.sin(angle) * 1.12,
          );
        });
        return new THREE.CatmullRomCurve3(points);
      }),
    [],
  );

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < count; i++) {
      const y = (i / (count - 1) - 0.5) * 15;
      for (let side = 0; side < 2; side++) {
        const angle = y * 1.12 + side * Math.PI;
        dummy.position.set(Math.cos(angle) * 1.12, y, Math.sin(angle) * 1.12);
        dummy.scale.setScalar(1);
        dummy.quaternion.identity();
        dummy.updateMatrix();
        nodes.current!.setMatrixAt(i * 2 + side, dummy.matrix);
      }
    }
    for (let i = 0; i < rungCount; i++) {
      const y = (i / (rungCount - 1) - 0.5) * 14.8;
      const angle = y * 1.12;
      const direction = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
      dummy.position.set(0, y, 0);
      dummy.quaternion.setFromUnitVectors(up, direction);
      dummy.scale.set(1, 2.24, 1);
      dummy.updateMatrix();
      rungs.current!.setMatrixAt(i, dummy.matrix);
    }
    nodes.current!.instanceMatrix.needsUpdate = true;
    rungs.current!.instanceMatrix.needsUpdate = true;
  }, [count, rungCount]);

  const ready = useRef(false);
  useFrame((state, delta) => {
    if (group.current) {
      group.current.rotation.y += Math.min(delta, 0.05) * 0.28;
      group.current.rotation.x = THREE.MathUtils.damp(
        group.current.rotation.x,
        state.pointer.y * 0.035,
        2,
        delta,
      );
    }
    if (!ready.current) {
      ready.current = true;
      onReady();
    }
  });
  return (
    <>
      <ambientLight intensity={1.15} />
      <directionalLight
        position={[-4, 5, 7]}
        intensity={3.5}
        color={palette.key}
      />
      <directionalLight
        position={[5, -2, 3]}
        intensity={2}
        color={palette.fill}
      />
      <group
        position={
          horizontal ? [0, 0, 0] : mobile ? [0.6, 0.3, -1] : [2.9, 0.1, 0]
        }
        rotation={[0, 0, horizontal ? -Math.PI / 2 : -0.64]}
        scale={horizontal ? 1.65 : mobile ? 0.79 : 1}
      >
        <group ref={group}>
          {curves.map((curve, index) => (
            <mesh key={index}>
              <tubeGeometry
                args={[curve, mobile ? 144 : 256, 0.065, 8, false]}
              />
              <meshStandardMaterial
                color={palette.strand}
                metalness={0.42}
                roughness={0.3}
              />
            </mesh>
          ))}
          <instancedMesh ref={nodes} args={[undefined, undefined, count * 2]}>
            <sphereGeometry args={[0.11, 12, 8]} />
            <meshStandardMaterial
              color={palette.node}
              metalness={0.35}
              roughness={0.28}
            />
          </instancedMesh>
          <instancedMesh ref={rungs} args={[undefined, undefined, rungCount]}>
            <cylinderGeometry args={[0.035, 0.035, 1, 7]} />
            <meshStandardMaterial
              color={palette.rung}
              metalness={0.25}
              roughness={0.46}
            />
          </instancedMesh>
        </group>
      </group>
    </>
  );
}

export default function DnaScene({
  active,
  onReady,
  onFailure,
  mobile,
  horizontal = false,
}: {
  active: boolean;
  onReady: () => void;
  onFailure: () => void;
  mobile: boolean;
  horizontal?: boolean;
}) {
  useEffect(() => {
    const canvas = document.querySelector(
      horizontal ? ".analysis-dna-stage canvas" : ".dna-stage canvas",
    );
    if (!canvas) return;
    canvas.addEventListener("webglcontextlost", onFailure);
    return () => canvas.removeEventListener("webglcontextlost", onFailure);
  }, [onFailure, horizontal]);
  return (
    <Canvas
      aria-hidden="true"
      dpr={[1, 2]}
      camera={{ position: [0, 0, 18], fov: 38 }}
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
      frameloop={active ? "always" : "demand"}
      fallback={null}
    >
      <Helix mobile={mobile} horizontal={horizontal} onReady={onReady} />
    </Canvas>
  );
}
