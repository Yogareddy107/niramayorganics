import * as THREE from 'three';

let scene, camera, renderer;
let particles;
let leaves = [];
let animationFrameId;
let container;
let isMobile = false;

export function initHeroThree() {
  container = document.getElementById('js-hero-canvas-container');
  if (!container) return;

  // Check if mobile (width < 768px)
  isMobile = window.innerWidth < 768;
  if (isMobile) {
    // Suspend WebGL on mobile for performance, rely on CSS fallback
    container.style.display = 'none';
    return;
  }

  // Create Scene
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xFBF8F2, 0.05);

  // Camera
  camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 100);
  camera.position.set(0, 0, 8);

  // Renderer
  renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  container.appendChild(renderer.domElement);

  // Generate Procedural Textures
  const noiseTexture = createNoiseTexture();

  // Pollen/Dust Particles
  const particleGeo = new THREE.BufferGeometry();
  const particleCount = 180;
  const posArr = new Float32Array(particleCount * 3);
  const velArr = new Float32Array(particleCount * 3);
  
  for (let i = 0; i < particleCount * 3; i += 3) {
    // Distribute in a sphere
    posArr[i] = (Math.random() - 0.5) * 12;
    posArr[i+1] = (Math.random() - 0.5) * 8;
    posArr[i+2] = (Math.random() - 0.5) * 8;
    
    // Velocity vectors
    velArr[i] = (Math.random() - 0.5) * 0.004;
    velArr[i+1] = (Math.random() * 0.005) + 0.002; // Float upwards
    velArr[i+2] = (Math.random() - 0.5) * 0.004;
  }
  
  particleGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  
  const particleMat = new THREE.PointsMaterial({
    size: 0.05,
    color: 0xB86A2D, // Caramel color
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending
  });
  
  particles = new THREE.Points(particleGeo, particleMat);
  scene.add(particles);

  // Sugarcane Leaves (Stylized curved planes in outer coordinates)
  createSugarcaneLeaves();

  // Lights
  // 1. Ambient
  const ambientLight = new THREE.AmbientLight(0xF4EBDD, 0.45);
  scene.add(ambientLight);

  // 2. Key Sun Light (Golden hour rim light from top-right-back)
  const sunLight = new THREE.DirectionalLight(0xB86A2D, 2.5);
  sunLight.position.set(5, 4, -4);
  scene.add(sunLight);

  // 3. Fill Light (Cooler cream from left front)
  const fillLight = new THREE.DirectionalLight(0xFBF8F2, 0.8);
  fillLight.position.set(-5, 2, 4);
  scene.add(fillLight);

  // 4. Point Light (Soft inner glow near jaggery)
  const pointLight = new THREE.PointLight(0xF4EBDD, 1.2, 8);
  pointLight.position.set(1, 1, 2);
  scene.add(pointLight);

  // Listeners
  window.addEventListener('resize', onWindowResize);
  document.addEventListener('mousemove', onMouseMove);

  // Run loop
  animate(0);
}

function createNoiseTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);
  
  const imgData = ctx.getImageData(0, 0, 512, 512);
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    const val = 128 + (Math.random() - 0.5) * 60;
    data[i] = val;
    data[i+1] = val;
    data[i+2] = val;
  }
  ctx.putImageData(imgData, 0, 0);
  
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 4);
  return texture;
}

function createSugarcaneLeaves() {
  // Simple curved ribbon geometry representing sugarcane leaves
  const leafCount = 4;
  const colors = [0x53663A, 0x485a32, 0x5e7342, 0x3d4b29];

  for (let i = 0; i < leafCount; i++) {
    // Generate curved path
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-4 - i * 0.5, -3, -1),
      new THREE.Vector3(-3.5 - i * 0.3, 1 + i * 0.2, 1),
      new THREE.Vector3(-2.8, 3, -0.5)
    );

    const points = curve.getPoints(15);
    const leafGeo = new THREE.BufferGeometry();
    
    // Create ribbon triangles
    const vertices = [];
    const width = 0.18 - i * 0.02;

    for (let j = 0; j < points.length; j++) {
      const p = points[j];
      // Offset vector perpendicular to curve (roughly along X)
      vertices.push(p.x - width, p.y, p.z);
      vertices.push(p.x + width, p.y, p.z);
    }

    const indices = [];
    for (let j = 0; j < points.length - 1; j++) {
      const idx = j * 2;
      indices.push(idx, idx + 1, idx + 2);
      indices.push(idx + 1, idx + 3, idx + 2);
    }

    leafGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    leafGeo.setIndex(indices);
    leafGeo.computeVertexNormals();

    const leafMat = new THREE.MeshStandardMaterial({
      color: colors[i],
      roughness: 0.85,
      metalness: 0.05,
      side: THREE.DoubleSide
    });

    const leafMesh = new THREE.Mesh(leafGeo, leafMat);
    // Position differently on the edges
    if (i % 2 === 0) {
      leafMesh.position.set(-2, -0.5, 1);
      leafMesh.rotation.set(0.1, 0.2, -0.15);
    } else {
      leafMesh.position.set(4, -1, -2);
      leafMesh.rotation.set(0.2, -0.4, 0.3);
    }
    
    scene.add(leafMesh);
    leaves.push({
      mesh: leafMesh,
      baseRotationX: leafMesh.rotation.x,
      baseRotationZ: leafMesh.rotation.z,
      speed: 0.3 + i * 0.1,
      amp: 0.04
    });
  }
}

// Mouse interaction targets
let mouseX = 0, mouseY = 0;
let targetMouseX = 0, targetMouseY = 0;

function onMouseMove(event) {
  targetMouseX = (event.clientX / window.innerWidth) - 0.5;
  targetMouseY = (event.clientY / window.innerHeight) - 0.5;
}

function onWindowResize() {
  if (!container || !camera || !renderer) return;
  camera.aspect = container.clientWidth / container.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(container.clientWidth, container.clientHeight);
}

// Dynamic parallax based on page scroll
let scrollProgress = 0;
export function updateHeroScroll(scrollRatio) {
  scrollProgress = scrollRatio;
}

function animate(time) {
  animationFrameId = requestAnimationFrame(animate);

  const elapsed = time * 0.001;

  // Smooth mouse movement interpolation
  mouseX += (targetMouseX - mouseX) * 0.05;
  mouseY += (targetMouseY - mouseY) * 0.05;

  // 2. Sway leaves in the wind
  leaves.forEach(leaf => {
    leaf.mesh.rotation.x = leaf.baseRotationX + Math.sin(elapsed * leaf.speed) * leaf.amp;
    leaf.mesh.rotation.z = leaf.baseRotationZ + Math.cos(elapsed * leaf.speed * 0.9) * leaf.amp * 0.8;
  });

  // 3. Move dust particles
  if (particles) {
    const posAttr = particles.geometry.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      let y = posAttr.getY(i);
      let x = posAttr.getX(i);
      let z = posAttr.getZ(i);

      // Increment position
      y += 0.002 + Math.sin(elapsed + i) * 0.0005;
      x += Math.sin(elapsed * 0.5 + i) * 0.001;
      z += Math.cos(elapsed * 0.4 + i) * 0.001;

      // Wrap boundaries
      if (y > 4) y = -4;
      if (x > 6) x = -6;
      if (x < -6) x = 6;
      if (z > 4) z = -4;
      if (z < -4) z = 4;

      posAttr.setXYZ(i, x, y, z);
    }
    particles.geometry.attributes.position.needsUpdate = true;
    particles.rotation.y = elapsed * 0.02;
  }

  // 4. Camera push (responds to mouse only, no scroll animation)
  if (camera) {
    camera.position.z = 8;
    camera.position.x = mouseX * 0.5;
    camera.position.y = -mouseY * 0.5;
    camera.lookAt(0, 0, 0);
  }

  renderer.render(scene, camera);
}

export function cleanupHeroThree() {
  if (animationFrameId) cancelAnimationFrame(animationFrameId);
  window.removeEventListener('resize', onWindowResize);
  document.removeEventListener('mousemove', onMouseMove);
  if (renderer && renderer.domElement && container) {
    container.removeChild(renderer.domElement);
  }
}
