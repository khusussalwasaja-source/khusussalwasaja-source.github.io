import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function randomGenerator(seed = 1487) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function makeBox(geometry, material, parent, position, scale, options = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  if (options.rotationY) mesh.rotation.y = options.rotationY;
  if (options.name) mesh.name = options.name;
  parent.add(mesh);
  return mesh;
}

function createVehicle(scene, random, index) {
  const group = new THREE.Group();
  const bus = index % 9 === 0;
  const length = bus ? 7.2 : 3.8 + random() * 0.8;
  const width = bus ? 2.15 : 1.85;
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: [0xe8dfcf, 0x73806f, 0xb97658, 0x414541, 0xc4a77e][index % 5],
    metalness: 0.48,
    roughness: 0.34
  });
  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x162a3c, metalness: 0.42, roughness: 0.18, clearcoat: 0.7
  });
  const darkMaterial = new THREE.MeshStandardMaterial({ color: 0x10151b, roughness: 0.8 });
  makeBox(new THREE.BoxGeometry(1, 1, 1), bodyMaterial, group, [0, 0.72, 0], [length, 0.82, width]);
  makeBox(new THREE.BoxGeometry(1, 1, 1), glassMaterial, group, [-0.2, 1.25, 0], [length * 0.46, 0.48, width * 0.88]);
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.18, 10);
  const wheelMeshes = [];
  for (const x of [-length * 0.31, length * 0.31]) {
    for (const z of [-width * 0.49, width * 0.49]) {
      const wheel = new THREE.Mesh(wheelGeo, darkMaterial);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(x, 0.36, z);
      group.add(wheel);
      wheelMeshes.push(wheel);
    }
  }
  const lampMaterial = new THREE.MeshBasicMaterial({ color: 0xffdba2 });
  for (const z of [-0.55, 0.55]) {
    makeBox(new THREE.BoxGeometry(0.12, 0.12, 0.12), lampMaterial, group, [length * 0.5, 0.8, z], [1, 1, 1]);
  }
  group.userData = {
    axis: index % 2 === 0 ? "x" : "z",
    lane: (index % 4 < 2 ? -1 : 1) * 3.4,
    direction: index % 4 < 2 ? 1 : -1,
    speed: (bus ? 8 : 12) + random() * 8,
    bound: 188,
    offset: -188 + random() * 376,
    laneIndex: index,
    wheels: wheelMeshes
  };
  group.position.y = 0;
  scene.add(group);
  return group;
}

function createPedestrian(scene, random, index) {
  const group = new THREE.Group();
  const coat = new THREE.MeshStandardMaterial({
    color: [0x65715e, 0xb9795d, 0xc9b99e, 0x4a4d46, 0x8b9782][index % 5],
    roughness: 0.86
  });
  const skin = new THREE.MeshStandardMaterial({ color: 0xb98567, roughness: 0.9 });
  const legs = new THREE.MeshStandardMaterial({ color: 0x222a36, roughness: 0.9 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.55, 3, 6), coat);
  torso.position.y = 1.0;
  group.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 7), skin);
  head.position.y = 1.47;
  group.add(head);
  const legGeo = new THREE.CylinderGeometry(0.07, 0.08, 0.55, 6);
  const legPivots = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(side * 0.12, 0.64, 0);
    const leg = new THREE.Mesh(legGeo, legs); leg.position.y = -0.27; pivot.add(leg); group.add(pivot); legPivots.push(pivot);
  }
  const lane = (index % 4 < 2 ? -1 : 1) * 10;
  const axis = index % 2 === 0 ? "x" : "z";
  group.userData = { axis, lane, offset: random() * 360 - 180, direction: index % 3 === 0 ? -1 : 1, speed: 0.65 + random() * 0.55, legPivots, phase: random() * Math.PI * 2 };
  group.position.set(axis === "x" ? group.userData.offset : lane, 0, axis === "z" ? group.userData.offset : lane);
  scene.add(group);
  return group;
}

function addStreetFurniture(scene, shared) {
  const { poleMaterial, lampMaterial } = shared;
  for (let lane = -180; lane <= 180; lane += 30) {
    for (const side of [-1, 1]) {
      const x = lane;
      const z = side * 8.8;
      const pole = makeBox(new THREE.BoxGeometry(0.16, 6, 0.16), poleMaterial, scene, [x, 3, z], [1, 1, 1]);
      const arm = makeBox(new THREE.BoxGeometry(1.2, 0.13, 0.13), poleMaterial, scene, [x + 0.48, 5.7, z], [1, 1, 1]);
      const lamp = makeBox(new THREE.BoxGeometry(0.42, 0.16, 0.3), lampMaterial, scene, [x + 0.95, 5.62, z], [1, 1, 1]);
      pole.userData.static = true;
      arm.userData.static = true;
      lamp.userData.static = true;
    }
  }
}

function createBuildingDistrict(scene, random, lowPower = false) {
  const buildingMaterial = new THREE.MeshStandardMaterial({ color: 0xc9b99f, metalness: 0.12, roughness: 0.78 });
  const windowGeometry = new THREE.BoxGeometry(1, 1, 1);
  const windowMaterial = new THREE.MeshStandardMaterial({
    color: 0xb38f61,
    emissive: 0x60472c,
    emissiveIntensity: 0.34,
    metalness: 0.18,
    roughness: 0.34
  });
  const maxWindows = lowPower ? 5500 : 15000;
  const windowInstances = new THREE.InstancedMesh(windowGeometry, windowMaterial, maxWindows);
  windowInstances.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  const dummy = new THREE.Object3D();
  let windowCount = 0;
  const buildingMeshes = [];
  const landmarks = [
    { title: "The Studio", description: "A space for selected creative work and experiments.", x: 21, z: 21 },
    { title: "The Archive", description: "A place for notes, ideas, and things worth keeping.", x: -21, z: 21 },
    { title: "The Exchange", description: "A starting point for questions and conversations.", x: 21, z: -21 }
  ];

  const districtMin = lowPower ? -4 : -5;
  const districtMax = lowPower ? 3 : 4;
  for (let gx = districtMin; gx <= districtMax; gx++) {
    for (let gz = districtMin; gz <= districtMax; gz++) {
      // Buildings sit in the middle of each block, not on top of the roads.
      const centerX = gx * 42 + 21 + (random() - 0.5) * 2;
      const centerZ = gz * 42 + 21 + (random() - 0.5) * 2;
      const buildingTotal = lowPower ? 1 + Math.floor(random() * 2) : 2 + Math.floor(random() * 3);
      for (let b = 0; b < buildingTotal; b++) {
        const width = 7 + random() * 8;
        const depth = 7 + random() * 8;
        const height = 10 + Math.pow(random(), 0.62) * 42;
        const bx = centerX + (random() - 0.5) * 8;
        const bz = centerZ + (random() - 0.5) * 8;
        const palette = [0xe0d3bf, 0xc8b79f, 0xb6a28b, 0xd9c8b2, 0x9e9a86, 0xb5bda5];
        buildingMaterial.color.setHex(palette[Math.floor(random() * palette.length)]);
        const building = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), buildingMaterial.clone());
        building.position.set(bx, height / 2, bz);
        building.userData.landmark = landmarks.find((point) => Math.hypot(point.x - bx, point.z - bz) < 12) || {
          title: "City district",
          description: "An interactive building in the portfolio city."
        };
        building.userData.isBuilding = true;
        scene.add(building);
        buildingMeshes.push(building);

        // Ground-floor shopfronts: recessed glazing, timber frames, signage and fabric awnings.
        // These give the street a recognizable small-town main-street silhouette.
        const frontZ = bz + depth / 2 + 0.09;
        const shopGlass = new THREE.MeshStandardMaterial({ color: 0x263b3c, metalness: 0.24, roughness: 0.22, emissive: 0x152321, emissiveIntensity: 0.12 });
        const shopTrim = new THREE.MeshStandardMaterial({ color: 0xeee0c8, roughness: 0.76 });
        const shopWood = new THREE.MeshStandardMaterial({ color: 0x765c43, roughness: 0.82 });
        const awningMaterial = new THREE.MeshStandardMaterial({
          color: [0x9b5946, 0x6f8068, 0xc2a77d, 0x8a7762][Math.floor(random() * 4)],
          roughness: 0.88
        });
        const shopCount = Math.max(1, Math.min(3, Math.floor(width / 3.2)));
        const shopWidth = (width - 0.8) / shopCount;
        for (let shop = 0; shop < shopCount; shop++) {
          const sx = bx - width / 2 + 0.4 + shopWidth * (shop + 0.5);
          const isDoor = shop === Math.floor(shopCount / 2);
          const glass = new THREE.Mesh(
            new THREE.BoxGeometry(shopWidth * (isDoor ? 0.48 : 0.78), isDoor ? 2.15 : 2.05, 0.12),
            isDoor ? shopWood : shopGlass
          );
          glass.position.set(sx, 1.25, frontZ);
          scene.add(glass);
          const header = new THREE.Mesh(new THREE.BoxGeometry(shopWidth * 0.94, 0.42, 0.2), shopTrim);
          header.position.set(sx, 2.55, frontZ + 0.05);
          scene.add(header);
          if (height > 13 && random() > 0.22) {
            const awning = new THREE.Mesh(new THREE.BoxGeometry(shopWidth * 0.98, 0.16, 1.05), awningMaterial);
            awning.position.set(sx, 3.02, frontZ + 0.48);
            awning.rotation.x = -0.08;
            scene.add(awning);
          }
        }
        const fascia = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 0.32, 0.22), shopWood);
        fascia.position.set(bx, 3.38, frontZ + 0.04);
        scene.add(fascia);

        // Thin roof edge and rooftop utility blocks add depth without heavy asset costs.
        const roofMaterial = new THREE.MeshStandardMaterial({ color: 0x686052, metalness: 0.22, roughness: 0.72 });
        const roof = new THREE.Mesh(new THREE.BoxGeometry(width + 0.18, 0.22, depth + 0.18), roofMaterial);
        roof.position.set(bx, height + 0.11, bz);
        scene.add(roof);
        if (random() > 0.38) {
          const utility = new THREE.Mesh(new THREE.BoxGeometry(width * 0.34, 1.1 + random() * 1.5, depth * 0.3), roofMaterial);
          utility.position.set(bx + width * 0.12, height + 0.7, bz - depth * 0.1);
          scene.add(utility);
        }

        const columnsX = clamp(Math.floor(width / 2.25), 2, 6);
        const columnsZ = clamp(Math.floor(depth / 2.25), 2, 6);
        const floors = clamp(Math.floor(height / 2.9), 3, lowPower ? 9 : 17);
        const sideOffsets = [
          { x: 0, z: depth / 2 + 0.035, rotation: 0, columns: columnsX },
          { x: 0, z: -depth / 2 - 0.035, rotation: Math.PI, columns: columnsX },
          { x: width / 2 + 0.035, z: 0, rotation: Math.PI / 2, columns: columnsZ },
          { x: -width / 2 - 0.035, z: 0, rotation: -Math.PI / 2, columns: columnsZ }
        ];
        for (const side of sideOffsets) {
          for (let floor = 1; floor <= floors; floor++) {
            for (let col = 0; col < side.columns; col++) {
              if (windowCount >= maxWindows || random() < (lowPower ? 0.22 : 0.13)) continue;
              const along = (col - (side.columns - 1) / 2) * (side.columns > 4 ? 2 : 2.3);
              dummy.position.set(
                bx + side.x + (Math.abs(side.x) > 0 ? 0 : along),
                floor * 2.65,
                bz + side.z + (Math.abs(side.z) > 0 ? 0 : along)
              );
              dummy.rotation.set(0, side.rotation, 0);
              dummy.scale.set(1.05, 1.35, 0.09);
              dummy.updateMatrix();
              windowInstances.setMatrixAt(windowCount++, dummy.matrix);
            }
          }
        }
      }
    }
  }
  windowInstances.count = windowCount;
  scene.add(windowInstances);
  return buildingMeshes;
}

function createRoadNetwork(scene) {
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x4a4841, roughness: 0.96, metalness: 0.02 });
  const sidewalk = new THREE.MeshStandardMaterial({ color: 0xb0a797, roughness: 0.92 });
  const lanePaint = new THREE.MeshStandardMaterial({ color: 0xe5d6b8, roughness: 0.84 });
  // A subtle procedural asphalt grain keeps the road from reading as a flat vector strip.
  const asphaltCanvas = document.createElement("canvas");
  asphaltCanvas.width = asphaltCanvas.height = 256;
  const asphaltContext = asphaltCanvas.getContext("2d");
  asphaltContext.fillStyle = "#4a4841";
  asphaltContext.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) {
    const shade = 55 + Math.floor(Math.random() * 45);
    asphaltContext.fillStyle = `rgba(${shade},${shade},${shade - 4},${Math.random() * 0.12})`;
    const size = Math.random() * 2 + 0.4;
    asphaltContext.fillRect(Math.random() * 256, Math.random() * 256, size, size);
  }
  const asphaltTexture = new THREE.CanvasTexture(asphaltCanvas);
  asphaltTexture.wrapS = asphaltTexture.wrapT = THREE.RepeatWrapping;
  asphaltTexture.repeat.set(8, 2);
  asphaltTexture.colorSpace = THREE.SRGBColorSpace;
  asphalt.map = asphaltTexture;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(460, 460), new THREE.MeshStandardMaterial({
    color: 0xb8ad9b, roughness: 1
  }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.18;
  scene.add(ground);

  // Instancing keeps hundreds of lane dashes to just two draw calls.
  const lineCount = 11;
  const dashCount = 37;
  const dashX = new THREE.InstancedMesh(new THREE.BoxGeometry(4.8, 0.025, 0.12), lanePaint, lineCount * dashCount);
  const dashZ = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.025, 4.8), lanePaint, lineCount * dashCount);
  dashX.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  dashZ.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  const marker = new THREE.Object3D();
  let indexX = 0;
  let indexZ = 0;

  for (let lane = -210; lane <= 210; lane += 42) {
    const roadX = new THREE.Mesh(new THREE.PlaneGeometry(460, 13), asphalt);
    roadX.rotation.x = -Math.PI / 2;
    roadX.position.set(0, -0.08, lane);
    scene.add(roadX);

    const roadZ = new THREE.Mesh(new THREE.PlaneGeometry(13, 460), asphalt);
    roadZ.rotation.x = -Math.PI / 2;
    roadZ.position.set(lane, -0.075, 0);
    scene.add(roadZ);

    for (const side of [-1, 1]) {
      const pavementX = new THREE.Mesh(new THREE.PlaneGeometry(460, 2.2), sidewalk);
      pavementX.rotation.x = -Math.PI / 2;
      pavementX.position.set(0, -0.01, lane + side * 7.75);
      scene.add(pavementX);

      const pavementZ = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 460), sidewalk);
      pavementZ.rotation.x = -Math.PI / 2;
      pavementZ.position.set(lane + side * 7.75, -0.005, 0);
      scene.add(pavementZ);
    }

    for (let dash = -216; dash <= 216; dash += 12) {
      marker.position.set(dash, -0.035, lane);
      marker.rotation.set(0, 0, 0);
      marker.updateMatrix();
      dashX.setMatrixAt(indexX++, marker.matrix);

      marker.position.set(lane, -0.03, dash);
      marker.rotation.set(0, 0, 0);
      marker.updateMatrix();
      dashZ.setMatrixAt(indexZ++, marker.matrix);
    }
  }

  dashX.count = indexX;
  dashZ.count = indexZ;
  scene.add(dashX, dashZ);

  // Raised curb edges and a pedestrian crossing at the central main-street junction.
  const curbMaterial = new THREE.MeshStandardMaterial({ color: 0xd0c4b0, roughness: 0.9 });
  for (const lane of [-210, -168, -126, -84, -42, 0, 42, 84, 126, 168, 210]) {
    for (const side of [-1, 1]) {
      const curbX = new THREE.Mesh(new THREE.BoxGeometry(460, 0.22, 0.22), curbMaterial);
      curbX.position.set(0, 0.02, lane + side * 6.62);
      scene.add(curbX);
      const curbZ = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 460), curbMaterial);
      curbZ.position.set(lane + side * 6.62, 0.02, 0);
      scene.add(curbZ);
    }
  }
  const crossingMaterial = new THREE.MeshStandardMaterial({ color: 0xf0e8d8, roughness: 0.9 });
  for (let stripe = 0; stripe < 9; stripe++) {
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.035, 4.2), crossingMaterial);
    mark.position.set(-5.1 + stripe * 1.28, -0.025, 8.4);
    scene.add(mark);
  }
}
function addStreetTrees(scene, random, lowPower = false) {
  const count = lowPower ? 28 : 56;
  const trunkGeometry = new THREE.CylinderGeometry(0.16, 0.24, 2.8, 5);
  const crownGeometry = new THREE.SphereGeometry(1, 7, 6);
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x76614c, roughness: 0.92 });
  const crownMaterial = new THREE.MeshStandardMaterial({ color: 0x78866b, roughness: 0.88 });
  const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, count);
  const crowns = new THREE.InstancedMesh(crownGeometry, crownMaterial, count);
  const marker = new THREE.Object3D();
  let placed = 0;
  for (let lane = -168; lane <= 168 && placed < count; lane += 42) {
    for (const side of [-1, 1]) {
      for (let along = -168; along <= 168 && placed < count; along += 84) {
        marker.position.set(along + (random() - 0.5) * 4, 1.4, lane + side * 10);
        marker.scale.set(1, 1, 1);
        marker.rotation.set(0, random() * Math.PI * 2, 0);
        marker.updateMatrix();
        trunks.setMatrixAt(placed, marker.matrix);
        marker.position.y = 3.15;
        const size = 1.8 + random() * 0.7;
        marker.scale.set(size, size * (0.9 + random() * 0.35), size);
        marker.updateMatrix();
        crowns.setMatrixAt(placed, marker.matrix);
        placed++;
      }
    }
  }
  trunks.count = placed;
  crowns.count = placed;
  scene.add(trunks, crowns);
}

export function createCity(canvas, callbacks = {}) {
  const random = randomGenerator();
  const coarsePointer = window.matchMedia?.("(pointer: coarse)")?.matches || window.innerWidth <= 760;
  const lowPower = coarsePointer
    || (navigator.deviceMemory && navigator.deviceMemory <= 6)
    || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 6);
  const basePixelRatio = Math.min(window.devicePixelRatio || 1, lowPower ? 1.05 : 1.5);
  let currentPixelRatio = basePixelRatio;
  let disposed = false;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower, alpha: false, powerPreference: "high-performance" });
  } catch (error) {
    console.warn("WebGL unavailable; using fallback.", error);
    canvas.hidden = true; callbacks.onFallback?.();
    return { setView() {}, move() {}, dispose() {} };
  }
  renderer.setPixelRatio(currentPixelRatio);
  renderer.setSize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.28;
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcfc3b0);
  scene.fog = new THREE.FogExp2(0xcfc3b0, 0.00185);
  const camera = new THREE.PerspectiveCamera(54, 1, 0.1, 700);
  camera.position.set(0, 8, 24);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 4, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.minDistance = 8;
  controls.maxDistance = 205;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.minPolarAngle = 0.08;
  controls.rotateSpeed = 0.52;
  controls.zoomSpeed = 0.8;
  controls.panSpeed = 0.6;
  controls.screenSpacePanning = false;

  scene.add(new THREE.HemisphereLight(0xffedcf, 0x65594b, 2.0));
  const sun = new THREE.DirectionalLight(0xffe0bb, 2.35);
  sun.position.set(-60, 95, 45);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xb0c0a5, 0.48);
  fill.position.set(55, 45, -75);
  scene.add(fill);

  const shared = {
    poleMaterial: new THREE.MeshStandardMaterial({ color: 0x5a554b, metalness: 0.3, roughness: 0.65 }),
    lampMaterial: new THREE.MeshStandardMaterial({ color: 0xffe4bd, emissive: 0xf0b86e, emissiveIntensity: 1.25 })
  };
  createRoadNetwork(scene);
  const buildings = createBuildingDistrict(scene, random, lowPower);
  addStreetFurniture(scene, shared);
  addStreetTrees(scene, random, lowPower);

  const vehicleCount = lowPower ? 10 : 20;
  const pedestrianCount = lowPower ? 8 : 16;
  const vehicles = Array.from({ length: vehicleCount }, (_, index) => createVehicle(scene, random, index));
  const pedestrians = Array.from({ length: pedestrianCount }, (_, index) => createPedestrian(scene, random, index));

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerStart = null;
  const onPointerDown = (event) => { pointerStart = { x: event.clientX, y: event.clientY }; };
  const onPointerUp = (event) => {
    if (!pointerStart) return;
    const moved = Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 6;
    pointerStart = null;
    if (moved) return;
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(buildings, false)[0];
    if (hit?.object?.userData?.landmark) callbacks.onLandmark?.(hit.object.userData.landmark);
    pointerStart = null;
  };
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointerup", onPointerUp);

  const resizeObserver = new ResizeObserver(() => {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  });
  resizeObserver.observe(canvas);

  let transition = null;
  const viewPresets = {
    street: { position: new THREE.Vector3(0, 4.4, 25), target: new THREE.Vector3(0, 1.55, 0) },
    aerial: { position: new THREE.Vector3(0, 112, 74), target: new THREE.Vector3(0, 0, 0) },
    reset: { position: new THREE.Vector3(0, 8, 25), target: new THREE.Vector3(0, 4, 0) }
  };

  function setView(name) {
    const preset = viewPresets[name];
    if (!preset) return;
    transition = {
      startPosition: camera.position.clone(),
      startTarget: controls.target.clone(),
      position: preset.position.clone(),
      target: preset.target.clone(),
      progress: 0
    };
  }

  function constrainCamera() {
    camera.position.x = clamp(camera.position.x, -215, 215);
    camera.position.z = clamp(camera.position.z, -215, 215);
    camera.position.y = clamp(camera.position.y, 2.2, 160);
    controls.target.x = clamp(controls.target.x, -215, 215);
    controls.target.z = clamp(controls.target.z, -215, 215);
    controls.target.y = clamp(controls.target.y, 0, 125);
  }

  function move(direction, distance = 2.1) {
    const forward = camera.getWorldDirection(new THREE.Vector3());
    forward.y = 0;
    if (forward.lengthSq() < 0.001) forward.set(0, 0, -1);
    forward.normalize();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    const offset = new THREE.Vector3();
    if (direction === "forward") offset.copy(forward);
    else if (direction === "back") offset.copy(forward).negate();
    else if (direction === "left") offset.copy(right).negate();
    else if (direction === "right") offset.copy(right);
    else if (direction === "rise") offset.set(0, 1, 0);
    else if (direction === "descend") offset.set(0, -1, 0);
    else return;
    offset.multiplyScalar(distance);
    camera.position.add(offset);
    controls.target.add(offset);
    constrainCamera();
  }

  const pressedKeys = new Set();
  const keyDirections = new Map([
    ["w", "forward"], ["arrowup", "forward"],
    ["s", "back"], ["arrowdown", "back"],
    ["a", "left"], ["arrowleft", "left"],
    ["d", "right"], ["arrowright", "right"],
    ["r", "rise"], ["f", "descend"]
  ]);
  const onKeyDown = (event) => {
    const direction = keyDirections.get(event.key.toLowerCase());
    if (!direction) return;
    const active = document.activeElement;
    if (active && (["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(active.tagName) || active.isContentEditable)) return;
    pressedKeys.add(direction);
    event.preventDefault();
  };
  const onKeyUp = (event) => {
    const direction = keyDirections.get(event.key.toLowerCase());
    if (direction) pressedKeys.delete(direction);
  };
  const onWindowBlur = () => pressedKeys.clear();
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onWindowBlur);

  let lastFrame = performance.now();
  let sampleTime = 0;
  let sampleFrames = 0;
  let elapsed = 0;
  let animationId = 0;

  function animate(now) {
    if (disposed) return;
    const delta = Math.min((now - lastFrame) / 1000, 0.05);
    lastFrame = now;
    elapsed += delta;
    sampleTime += delta;
    sampleFrames++;

    if (transition) {
      transition.progress = Math.min(1, transition.progress + delta * 1.45);
      const t = 1 - Math.pow(1 - transition.progress, 3);
      camera.position.lerpVectors(transition.startPosition, transition.position, t);
      controls.target.lerpVectors(transition.startTarget, transition.target, t);
      if (transition.progress >= 1) {
        camera.position.copy(transition.position);
        controls.target.copy(transition.target);
        transition = null;
      }
    }

    for (const vehicle of vehicles) {
      const data = vehicle.userData;
      data.offset += data.speed * data.direction * delta;
      if (data.offset > data.bound) data.offset = -data.bound;
      if (data.offset < -data.bound) data.offset = data.bound;
      if (data.axis === "x") {
        vehicle.position.set(data.offset, 0, data.lane);
        vehicle.rotation.y = data.direction > 0 ? 0 : Math.PI;
      } else {
        vehicle.position.set(data.lane, 0, data.offset);
        vehicle.rotation.y = data.direction > 0 ? -Math.PI / 2 : Math.PI / 2;
      }
      for (const wheel of data.wheels) wheel.rotation.z += data.direction * delta * 7;
    }
    for (const pedestrian of pedestrians) {
      const data = pedestrian.userData;
      data.offset += data.speed * data.direction * delta;
      if (data.offset > 188) data.offset = -188;
      if (data.offset < -188) data.offset = 188;
      if (data.axis === "x") pedestrian.position.set(data.offset, 0, data.lane);
      else pedestrian.position.set(data.lane, 0, data.offset);
      const stride = Math.sin(elapsed * 7 * data.speed + data.phase);
      data.legPivots[0].rotation.x = stride * 0.58;
      data.legPivots[1].rotation.x = -stride * 0.58;
      pedestrian.rotation.y = data.axis === "x" ? (data.direction > 0 ? Math.PI / 2 : -Math.PI / 2) : (data.direction > 0 ? 0 : Math.PI);
    }

    if (pressedKeys.size) {
      const forward = camera.getWorldDirection(new THREE.Vector3());
      forward.y = 0;
      if (forward.lengthSq() < 0.001) forward.set(0, 0, -1);
      forward.normalize();
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
      const direction = new THREE.Vector3();
      if (pressedKeys.has("forward")) direction.add(forward);
      if (pressedKeys.has("back")) direction.sub(forward);
      if (pressedKeys.has("right")) direction.add(right);
      if (pressedKeys.has("left")) direction.sub(right);
      if (pressedKeys.has("rise")) direction.y += 1;
      if (pressedKeys.has("descend")) direction.y -= 1;
      if (direction.lengthSq() > 0) {
        direction.normalize().multiplyScalar(delta * 15);
        camera.position.add(direction);
        controls.target.add(direction);
        constrainCamera();
      }
    }
    controls.update();
    constrainCamera();
    renderer.render(scene, camera);

    if (sampleTime >= 5) {
      const average = sampleTime / Math.max(sampleFrames, 1);
      const desired = average > 0.035
        ? Math.max(0.72, currentPixelRatio - 0.12)
        : average < 0.021
          ? Math.min(basePixelRatio, currentPixelRatio + 0.04)
          : currentPixelRatio;
      if (Math.abs(desired - currentPixelRatio) > 0.02) {
        currentPixelRatio = desired;
        renderer.setPixelRatio(currentPixelRatio);
        renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      }
      sampleTime = 0;
      sampleFrames = 0;
    }
    animationId = requestAnimationFrame(animate);
  }

  const onVisibilityChange = () => {
    if (document.hidden) {
      cancelAnimationFrame(animationId);
    } else if (!disposed) {
      lastFrame = performance.now();
      animationId = requestAnimationFrame(animate);
    }
  };
  document.addEventListener("visibilitychange", onVisibilityChange);

  const contextLost = (event) => {
    event.preventDefault();
    canvas.hidden = true;
    callbacks.onFallback?.();
  };
  canvas.addEventListener("webglcontextlost", contextLost, false);
  renderer.setSize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, false);
  callbacks.onReady?.();
  animationId = requestAnimationFrame(animate);

  return {
    setView,
    move,
    dispose() {
      disposed = true;
      cancelAnimationFrame(animationId);
      resizeObserver.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("webglcontextlost", contextLost);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      controls.dispose();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onWindowBlur);
      scene.traverse((object) => {
        object.geometry?.dispose?.();
        if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose?.());
        else object.material?.dispose?.();
      });
      renderer.dispose();
    }
  };
}
