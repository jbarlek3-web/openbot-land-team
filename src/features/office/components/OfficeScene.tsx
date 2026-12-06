"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import type { Object3D, Mesh, Vector3 } from "three";
import { agentNodeName, findAgentNumber, OFFICE_CAMERA, OFFICE_LIGHTING, OFFICE_MODEL } from "@/features/office/office.config";
import { OFFICE_STATUS_STYLE, type OfficeStatus } from "@/features/office/office.status";

type LoadState =
  | { kind: "loading"; percent: number }
  | { kind: "ready"; clips: number }
  | { kind: "error"; message: string }
  | { kind: "unsupported" };

interface OfficeSceneProps {
  selected: number | null;
  onSelect: (agentNumber: number | null) => void;
  paused: boolean;
  /** Live status per robot number; drives the floor discs and approval markers. */
  statuses: Record<number, OfficeStatus>;
}

/** Imperative handle the React layer uses to steer the running scene. */
interface SceneControl {
  focusAgent: (agentNumber: number | null) => void;
  setPaused: (paused: boolean) => void;
  setStatuses: (statuses: Record<number, OfficeStatus>) => void;
}

function webglAvailable(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * Renders the animated Land Development office. three.js is loaded on demand
 * so it never lands in the bundle of other pages. All 44 baked clips play
 * together and loop (the Blender export contract); robots are picked by
 * walking from the hit mesh up to its AgentNN node.
 */
export function OfficeScene({ selected, onSelect, paused, statuses }: OfficeSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const controlRef = useRef<SceneControl | null>(null);
  const onSelectRef = useRef(onSelect);
  const [state, setState] = useState<LoadState>({ kind: "loading", percent: 0 });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (!webglAvailable()) {
      setState({ kind: "unsupported" });
      return;
    }

    let disposed = false;
    const cleanups: Array<() => void> = [];
    setState({ kind: "loading", percent: 0 });

    (async () => {
      const THREE = await import("three");
      const [{ OrbitControls }, { GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
        import("three/examples/jsm/controls/OrbitControls.js"),
        import("three/examples/jsm/loaders/GLTFLoader.js"),
        import("three/examples/jsm/libs/meshopt_decoder.module.js"),
      ]);
      if (disposed) return;

      const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
      // Phones and tablets get a lower pixel-ratio cap: the scene is fill-rate bound.
      const coarse = window.matchMedia("(pointer: coarse)").matches;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, coarse ? 1.5 : 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = OFFICE_LIGHTING.exposure;
      renderer.domElement.className = "block h-full w-full touch-none";
      renderer.domElement.setAttribute("aria-label", "3D view of the AI Agent Land Development office");
      renderer.domElement.setAttribute("role", "img");
      container.appendChild(renderer.domElement);
      cleanups.push(() => {
        renderer.setAnimationLoop(null);
        renderer.dispose();
        renderer.domElement.remove();
      });

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0b1220);
      const camera = new THREE.PerspectiveCamera(OFFICE_CAMERA.fov, 1, 0.1, 200);
      camera.position.set(...OFFICE_CAMERA.position);
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(...OFFICE_CAMERA.target);
      controls.enableDamping = true;
      controls.minDistance = OFFICE_CAMERA.minDistance;
      controls.maxDistance = OFFICE_CAMERA.maxDistance;
      controls.maxPolarAngle = Math.PI * 0.49;
      cleanups.push(() => controls.dispose());

      // The GLB carries its own 9 punctual lights; these only lift the shadows.
      scene.add(new THREE.HemisphereLight(0xdff4ff, 0x1a2438, OFFICE_LIGHTING.hemisphere));
      const key = new THREE.DirectionalLight(0xffffff, OFFICE_LIGHTING.key);
      key.position.set(-8, 14, 10);
      scene.add(key);

      // Selection ring that follows the selected robot's root motion.
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.5, 0.66, 48),
        new THREE.MeshBasicMaterial({ color: 0xf2b84b, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
      ) as Mesh;
      ring.rotation.x = -Math.PI / 2;
      ring.visible = false;
      scene.add(ring);

      const resize = () => {
        const { clientWidth, clientHeight } = container;
        if (!clientWidth || !clientHeight) return;
        renderer.setSize(clientWidth, clientHeight, false);
        camera.aspect = clientWidth / clientHeight;
        // Portrait screens get a wider lens so the roof sign and both wings stay in frame.
        camera.fov = camera.aspect < 1 ? OFFICE_CAMERA.portraitFov : OFFICE_CAMERA.fov;
        camera.updateProjectionMatrix();
      };
      const observer = new ResizeObserver(resize);
      observer.observe(container);
      cleanups.push(() => observer.disconnect());
      resize();

      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);

      let gltf;
      try {
        gltf = await loader.loadAsync(OFFICE_MODEL.url, (event) => {
          if (disposed) return;
          const total = event.total || OFFICE_MODEL.bytes;
          setState({ kind: "loading", percent: Math.min(99, Math.round((event.loaded / total) * 100)) });
        });
      } catch (error) {
        if (!disposed) {
          console.error("Office model failed to load", error);
          setState({ kind: "error", message: "The office model could not be loaded." });
        }
        return;
      }
      if (disposed) return;

      scene.add(gltf.scene);
      gltf.scene.traverse((object) => {
        const light = object as Object3D & { isLight?: boolean; intensity?: number };
        if (light.isLight && typeof light.intensity === "number") light.intensity *= OFFICE_LIGHTING.modelLightScale;
      });
      cleanups.push(() => {
        gltf.scene.traverse((object) => {
          const mesh = object as Mesh;
          if (!mesh.isMesh) return;
          mesh.geometry?.dispose();
          const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const material of materials) {
            for (const value of Object.values(material ?? {})) {
              if (value && typeof value === "object" && "isTexture" in value) (value as { dispose: () => void }).dispose();
            }
            material?.dispose();
          }
        });
      });

      const agents = new Map<number, Object3D>();
      const heights = new Map<number, number>();
      const box = new THREE.Box3();
      const size = new THREE.Vector3();
      for (let n = 1; n <= OFFICE_MODEL.agentCount; n += 1) {
        const node = gltf.scene.getObjectByName(agentNodeName(n));
        if (!node) continue;
        agents.set(n, node);
        box.setFromObject(node).getSize(size);
        heights.set(n, Number.isFinite(size.y) && size.y > 0 ? size.y : 3.5);
      }

      // Status disc under every robot and an approval marker above any robot
      // with a pending approval. Geometry is shared; one material per status.
      const discGeometry = new THREE.CircleGeometry(0.42, 32);
      const statusMaterials = Object.fromEntries(
        (Object.keys(OFFICE_STATUS_STYLE) as OfficeStatus[]).map((status) => [
          status,
          new THREE.MeshBasicMaterial({
            color: OFFICE_STATUS_STYLE[status].color,
            transparent: true,
            opacity: status === "idle" ? 0.35 : 0.7,
            depthWrite: false,
          }),
        ]),
      ) as Record<OfficeStatus, InstanceType<typeof THREE.MeshBasicMaterial>>;
      const beaconGeometry = new THREE.OctahedronGeometry(0.22);
      const beaconMaterial = new THREE.MeshBasicMaterial({ color: OFFICE_STATUS_STYLE.awaiting_approval.color });
      const discs = new Map<number, Mesh>();
      const beacons = new Map<number, Mesh>();
      for (const n of agents.keys()) {
        const disc = new THREE.Mesh(discGeometry, statusMaterials.idle) as Mesh;
        disc.rotation.x = -Math.PI / 2;
        disc.renderOrder = 1;
        scene.add(disc);
        discs.set(n, disc);
        const beacon = new THREE.Mesh(beaconGeometry, beaconMaterial) as Mesh;
        beacon.visible = false;
        scene.add(beacon);
        beacons.set(n, beacon);
      }
      cleanups.push(() => {
        discGeometry.dispose();
        beaconGeometry.dispose();
        beaconMaterial.dispose();
        for (const material of Object.values(statusMaterials)) material.dispose();
      });

      const mixer = new THREE.AnimationMixer(gltf.scene);
      for (const clip of gltf.animations) {
        mixer.clipAction(clip).setLoop(THREE.LoopRepeat, Infinity).play();
      }
      if (gltf.animations.length !== OFFICE_MODEL.expectedClips) {
        console.warn(`Office model has ${gltf.animations.length} clips; expected ${OFFICE_MODEL.expectedClips}.`);
      }

      let focused: number | null = null;
      let isPaused = false;
      const worldPos: Vector3 = new THREE.Vector3();
      const desiredTarget = new THREE.Vector3(...OFFICE_CAMERA.target);

      controlRef.current = {
        focusAgent(agentNumber) {
          focused = agentNumber;
          const node = agentNumber ? agents.get(agentNumber) : undefined;
          if (node) {
            node.getWorldPosition(worldPos);
            desiredTarget.set(worldPos.x, worldPos.y + 1.2, worldPos.z);
          } else {
            desiredTarget.set(...OFFICE_CAMERA.target);
          }
        },
        setPaused(value) {
          isPaused = value;
        },
        setStatuses(next) {
          for (const [n, disc] of discs) {
            const status = next[n] ?? "idle";
            disc.material = statusMaterials[status];
            const beacon = beacons.get(n);
            if (beacon) beacon.visible = status === "awaiting_approval";
          }
        },
      };

      // Picking: a click (not a drag) selects the robot under the pointer.
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let downAt: { x: number; y: number } | null = null;
      const pickAt = (clientX: number, clientY: number): number | null => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
        raycaster.setFromCamera(pointer, camera);
        for (const hit of raycaster.intersectObject(gltf.scene, true)) {
          const value = findAgentNumber(hit.object as unknown as Parameters<typeof findAgentNumber>[0]);
          if (value !== null) return value;
        }
        return null;
      };
      const onPointerDown = (event: PointerEvent) => {
        downAt = { x: event.clientX, y: event.clientY };
      };
      const onPointerUp = (event: PointerEvent) => {
        if (!downAt) return;
        const moved = Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y);
        downAt = null;
        if (moved > 6) return;
        onSelectRef.current(pickAt(event.clientX, event.clientY));
      };
      const onPointerMove = (event: PointerEvent) => {
        if (event.pointerType !== "mouse" || downAt) return;
        renderer.domElement.style.cursor = pickAt(event.clientX, event.clientY) ? "pointer" : "grab";
      };
      renderer.domElement.addEventListener("pointerdown", onPointerDown);
      renderer.domElement.addEventListener("pointerup", onPointerUp);
      renderer.domElement.addEventListener("pointermove", onPointerMove);
      cleanups.push(() => {
        renderer.domElement.removeEventListener("pointerdown", onPointerDown);
        renderer.domElement.removeEventListener("pointerup", onPointerUp);
        renderer.domElement.removeEventListener("pointermove", onPointerMove);
      });

      // Stop rendering while the tab is hidden to save battery and GPU.
      const clock = new THREE.Clock();
      const onVisibility = () => {
        if (document.hidden) renderer.setAnimationLoop(null);
        else {
          clock.getDelta();
          renderer.setAnimationLoop(frame);
        }
      };
      document.addEventListener("visibilitychange", onVisibility);
      cleanups.push(() => document.removeEventListener("visibilitychange", onVisibility));

      const frame = () => {
        const delta = Math.min(clock.getDelta(), 0.1);
        if (!isPaused) mixer.update(delta);
        const elapsed = clock.elapsedTime;
        for (const [n, agentNode] of agents) {
          agentNode.getWorldPosition(worldPos);
          discs.get(n)?.position.set(worldPos.x, worldPos.y + 0.02, worldPos.z);
          const beacon = beacons.get(n);
          if (beacon?.visible) {
            beacon.position.set(worldPos.x, worldPos.y + (heights.get(n) ?? 3.5) + 0.35 + Math.sin(elapsed * 2.4 + n) * 0.08, worldPos.z);
            beacon.rotation.y = elapsed * 1.5;
          }
        }
        const node = focused ? agents.get(focused) : undefined;
        if (node) {
          node.getWorldPosition(worldPos);
          ring.position.set(worldPos.x, worldPos.y + 0.03, worldPos.z);
          ring.visible = true;
          desiredTarget.set(worldPos.x, worldPos.y + 1.2, worldPos.z);
        } else {
          ring.visible = false;
        }
        controls.target.lerp(desiredTarget, 0.06);
        controls.update();
        renderer.render(scene, camera);
      };
      renderer.setAnimationLoop(frame);
      cleanups.push(() => mixer.stopAllAction());

      setState({ kind: "ready", clips: gltf.animations.length });
    })().catch((error: unknown) => {
      if (disposed) return;
      console.error("Office scene failed to start", error);
      setState({ kind: "error", message: "The 3D office could not start in this browser." });
    });

    return () => {
      disposed = true;
      controlRef.current = null;
      for (const cleanup of cleanups.reverse()) {
        try {
          cleanup();
        } catch {
          // Best-effort teardown; never throw during unmount.
        }
      }
    };
  }, [attempt]);

  useEffect(() => {
    controlRef.current?.focusAgent(selected);
  }, [selected, state.kind]);

  useEffect(() => {
    controlRef.current?.setPaused(paused);
  }, [paused, state.kind]);

  useEffect(() => {
    controlRef.current?.setStatuses(statuses);
  }, [statuses, state.kind]);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-lg border border-line bg-[#0b1220]">
      <div ref={containerRef} className="absolute inset-0" />
      {state.kind === "loading" ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-sm text-white/80" role="status" aria-live="polite">
          <span>Loading office… {state.percent}%</span>
          <div className="h-1.5 w-56 overflow-hidden rounded-full bg-white/15">
            <div className="h-full bg-forest-500 transition-[width]" style={{ width: `${state.percent}%` }} />
          </div>
        </div>
      ) : null}
      {state.kind === "error" ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-sm text-white/80" role="alert">
          <span>{state.message}</span>
          <Button size="sm" label="Retry" onClick={() => setAttempt((n) => n + 1)} />
        </div>
      ) : null}
      {state.kind === "unsupported" ? (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white/80" role="alert">
          This browser has WebGL turned off, so the 3D office cannot be shown. The roster beside it still works.
        </div>
      ) : null}
      {state.kind === "ready" ? (
        <div className="pointer-events-none absolute left-3 top-3 rounded-md bg-black/45 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-white/80">
          Drag to orbit · scroll to zoom · tap a robot
        </div>
      ) : null}
    </div>
  );
}
