import * as THREE from 'three';

let scene, camera, renderer;
let packageMesh;
let sweepLight;
let container;
let animationFrameId;
let isMobile = false;

export function initRevealThree() {
  container = document.getElementById('js-reveal-canvas-container');
  if (!container) return;

  isMobile = window.innerWidth < 768;
  if (isMobile) {
    // Disable WebGL on mobile, fallback to CSS/Image styling
    container.style.display = 'none';
    return;
  }

  // Create Scene
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x171411, 0.1);

  // Camera
  camera = new THREE.PerspectiveCamera(40, container.clientWidth / container.clientHeight, 0.1, 100);
  camera.position.set(0, 0, 5.5);

  // Renderer
  renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  container.appendChild(renderer.domElement);

  // Textures
  const paperNoise = createPaperTexture();

  // Create Premium Box Geometry
  // 1.8 width, 2.8 height, 1.2 depth
  const geometry = new THREE.BoxGeometry(1.6, 2.6, 1.1, 1, 1, 1);

  // Cardboard/Paper Material (Dark Charcoal, extremely matte, high bump mapping for texture)
  const material = new THREE.MeshStandardMaterial({
    color: 0x1A1410, // Dark organic charcoal brown
    roughness: 0.95,
    metalness: 0.05,
    bumpMap: paperNoise,
    bumpScale: 0.008,
  });

  packageMesh = new THREE.Mesh(geometry, material);
  packageMesh.position.set(0, 0, 0);
  packageMesh.rotation.set(0.15, -0.4, 0.05);
  scene.add(packageMesh);

  // Lighting
  // 1. Dim ambient to see dark outline
  const ambient = new THREE.AmbientLight(0x171411, 0.35);
  scene.add(ambient);

  // 2. Soft fill light from front (extremely low intensity)
  const frontFill = new THREE.DirectionalLight(0xF4EBDD, 0.15);
  frontFill.position.set(-2, 1, 3);
  scene.add(frontFill);

  // 3. Golden Sweep Spotlight (creates the premium rim lighting silhouette)
  sweepLight = new THREE.SpotLight(0xB86A2D, 18, 12, Math.PI / 4, 0.6, 1);
  sweepLight.position.set(-4, 2, 2);
  sweepLight.target = packageMesh;
  scene.add(sweepLight);

  // Listeners
  window.addEventListener('resize', onWindowResize);
  document.addEventListener('mousemove', onMouseMove);

  animate(0);
}

function createPaperTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  
  // Add paper grains
  const imgData = ctx.getImageData(0, 0, 256, 256);
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    const val = 128 + (Math.random() - 0.5) * 35;
    data[i] = val;
    data[i+1] = val;
    data[i+2] = val;
  }
  ctx.putImageData(imgData, 0, 0);
  
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  return texture;
}

function onWindowResize() {
  if (!container || !camera || !renderer) return;
  camera.aspect = container.clientWidth / container.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(container.clientWidth, container.clientHeight);
}

// Mouse interaction
let mouseX = 0, mouseY = 0;
let targetMouseX = 0, targetMouseY = 0;

function onMouseMove(event) {
  // Capture coordinates when cursor is in the bottom part of screen
  const rect = container.getBoundingClientRect();
  if (event.clientY >= rect.top && event.clientY <= rect.bottom) {
    targetMouseX = (event.clientX / window.innerWidth) - 0.5;
    targetMouseY = (event.clientY / window.innerHeight) - 0.5;
  }
}

// Update light sweep position based on page scroll (0.0 to 1.0)
let scrollProgress = 0;
export function updateRevealScroll(scrollRatio) {
  scrollProgress = scrollRatio;
}

function animate(time) {
  animationFrameId = requestAnimationFrame(animate);

  const elapsed = time * 0.001;

  // Interp mouse
  mouseX += (targetMouseX - mouseX) * 0.05;
  mouseY += (targetMouseY - mouseY) * 0.05;

  // Gently rotate the box
  if (packageMesh) {
    packageMesh.rotation.y = -0.4 + Math.sin(elapsed * 0.15) * 0.03 + mouseX * 0.25;
    packageMesh.rotation.x = 0.15 + mouseY * 0.15;
  }

  // Animate Sweep light horizontally from left (-5) to right (+5) based on scroll and mouse
  if (sweepLight) {
    // Scroll progress maps from -5 (left) to 5 (right)
    const targetX = -5 + (scrollProgress * 10) + (mouseX * 2);
    sweepLight.position.x += (targetX - sweepLight.position.x) * 0.1;
    
    // Y moves with mouse
    sweepLight.position.y += (2 - (mouseY * 2) - sweepLight.position.y) * 0.1;
    
    // Pulse light intensity slightly to simulate heat / energy
    sweepLight.intensity = 15 + Math.sin(elapsed * 4.0) * 1.5;
  }

  renderer.render(scene, camera);
}

export function cleanupRevealThree() {
  if (animationFrameId) cancelAnimationFrame(animationFrameId);
  window.removeEventListener('resize', onWindowResize);
  document.removeEventListener('mousemove', onMouseMove);
  if (renderer && renderer.domElement && container) {
    container.removeChild(renderer.domElement);
  }
}
