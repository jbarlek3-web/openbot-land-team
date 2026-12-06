"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

const MODEL_URL = "/office/office-web.glb";

type LoadState =
  | { kind: "loading"; percent: number | null }
  | { kind: "ready"; agents: number }
  | { kind: "error"; message: string };

export function OfficeViewer() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<LoadState>({ kind: "loading", percent: null });
  const [selected, setSelected] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let disposed = false;
    let raf = 0;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a1622);
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
    camera.position.set(-11.5, 8.8, 16.5);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 2.15, 0);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI * 0.49;

    scene.add(new THREE.HemisphereLight(0xdff4ff, 0x1a2438, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(-8, 14, 10);
    scene.add(key);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.7, 48),
      new THREE.MeshBasicMaterial({ color: 0xffc46b, side: THREE.DoubleSide, transparent: true, opacity: 0.95 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    scene.add(ring);

    const agents = new Map<string, THREE.Object3D>();
    let selectedNode: THREE.Object3D | null = null;
    let mixer: THREE.AnimationMixer | null = null;
    const clock = new THREE.Clock();

    const resize = () => {
      const width = mount.clientWidth || 1;
      const height = mount.clientHeight || 1;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(mount);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downAt: { x: number; y: number } | null = null;
    const onPointerDown = (event: PointerEvent) => {
      downAt = { x: event.clientX, y: event.clientY };
    };
    const onPointerUp = (event: PointerEvent) => {
      if (!downAt) return;
      const moved = Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y);
      downAt = null;
      if (moved > 6) return; // it was an orbit drag, not a tap
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects([...agents.values()], true);
      for (const hit of hits) {
        let node: THREE.Object3D | null = hit.object;
        while (node && !/^Agent\d{2}$/.test(node.name)) node = node.parent;
        if (node) {
          selectedNode = node;
          setSelected(node.name);
          return;
        }
      }
      selectedNode = null;
      setSelected(null);
    };
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.load(
      MODEL_URL,
      (gltf) => {
        if (disposed) return;
        scene.add(gltf.scene);
        gltf.scene.traverse((node) => {
          if (/^Agent\d{2}$/.test(node.name)) agents.set(node.name, node);
        });
        mixer = new THREE.AnimationMixer(gltf.scene);
        // All 44 clips (AgentXX_Anim + AgentXX_Root) play together, looping.
        for (const clip of gltf.animations) {
          mixer.clipAction(clip).setLoop(THREE.LoopRepeat, Infinity).play();
        }
        setState({ kind: "ready", agents: agents.size });
      },
      (event) => {
        if (disposed) return;
        setState({
          kind: "loading",
          percent: event.total > 0 ? Math.round((event.loaded / event.total) * 100) : null,
        });
      },
      (error) => {
        if (disposed) return;
        console.error("Office model failed to load", error);
        setState({ kind: "error", message: "The office model could not be loaded." });
      },
    );

    const worldPos = new THREE.Vector3();
    const tick = () => {
      if (disposed) return;
      raf = requestAnimationFrame(tick);
      const delta = clock.getDelta();
      if (mixer) mixer.update(delta);
      if (selectedNode) {
        selectedNode.getWorldPosition(worldPos);
        ring.position.set(worldPos.x, 0.06, worldPos.z);
        ring.visible = true;
      } else {
        ring.visible = false;
      }
      controls.update();
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      controls.dispose();
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, [attempt]);

  return (
    <div className="relative h-[70vh] min-h-[420px] w-full overflow-hidden rounded-xl border border-line bg-[#0a1622]">
      <div ref={mountRef} className="absolute inset-0" />
      <div className="pointer-events-none absolute left-4 top-4 rounded-lg bg-black/55 px-3 py-2 text-sm text-white">
        {state.kind === "loading" &&
          (state.percent === null ? "Loading office..." : `Loading office ${state.percent}%`)}
        {state.kind === "ready" &&
          (selected
            ? `${selected} selected — tap another robot or empty floor`
            : `${state.agents} of 22 agents in scene — drag to orbit, tap a robot`)}
        {state.kind === "error" && state.message}
      </div>
      {state.kind === "error" && (
        <button
          type="button"
          onClick={() => {
            setState({ kind: "loading", percent: null });
            setAttempt((value) => value + 1);
          }}
          className="absolute bottom-4 left-4 rounded-lg bg-white px-4 py-2 text-sm font-medium text-black"
        >
          Retry loading the office
        </button>
      )}
    </div>
  );
}
