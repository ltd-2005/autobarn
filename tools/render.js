// Studio stills of the car for the content sections (run via scripts/renders.mjs).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
const pm = new THREE.PMREMGenerator(renderer);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 100);
const key = new THREE.DirectionalLight('#ffe0b8', 3); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
const rim = new THREE.DirectionalLight('#9fc3ff', 1.5);
scene.add(key, rim);
const floorMat = new THREE.ShadowMaterial({ opacity: 0.35 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
scene.add(floor);

const gltf = await new GLTFLoader().loadAsync('/public/models/car.glb');
const car = gltf.scene; car.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
scene.add(car);

window.shot = ({ w, h, pos, target, fov, keyPos, rimPos, env, exposure, shadow }) => {
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = fov;
  camera.position.set(...pos); camera.lookAt(...target); camera.updateProjectionMatrix();
  key.position.set(...keyPos); rim.position.set(...rimPos);
  scene.environmentIntensity = env; renderer.toneMappingExposure = exposure; floorMat.opacity = shadow;
  renderer.setClearColor(0, 0);
  renderer.render(scene, camera);
  return canvas.toDataURL('image/png');
};
window.ready = true;
