import * as THREE from 'three';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

let scene, camera, renderer;
let particleSystem;
let container;
let animationFrameId;
let isMobile = false;

// Particle states data
const PARTICLE_STATES = {
  0: { color: new THREE.Color('#53663A'), size: 0.08, speedY: -0.002, noiseX: 0.005, noiseZ: 0.005 }, // Sugarcane (green leaves)
  1: { color: new THREE.Color('#B86A2D'), size: 0.05, speedY: -0.015, noiseX: 0.002, noiseZ: 0.002 }, // Juice (falling droplets)
  2: { color: new THREE.Color('#6B351D'), size: 0.07, speedY: 0.012, noiseX: 0.008, noiseZ: 0.008 }, // Heat (steam/bubbles)
  3: { color: new THREE.Color('#F4EBDD'), size: 0.06, speedY: 0.001, noiseX: 0.004, noiseZ: 0.004 }  // Jaggery (crystalline shards)
};

export function initTransformation() {
  container = document.getElementById('js-transform-canvas-container');
  if (!container) return;

  isMobile = window.innerWidth < 768;
  if (isMobile) {
    // Rely on simple static mobile fallback
    container.style.display = 'none';
    setupScrollTriggerDOMOnly();
    return;
  }

  // Create Scene
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xFBF8F2, 0.08);

  // Camera
  camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 100);
  camera.position.z = 6;

  // Renderer
  renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  // Create morphable particle system
  createTransformParticles();

  // Simple ambient lighting
  const ambient = new THREE.AmbientLight(0xffffff, 0.8);
  scene.add(ambient);

  // Window resize listener
  window.addEventListener('resize', onWindowResize);

  // Scroll Trigger bindings
  setupScrollTriggerWebGL();

  // Run WebGL loop
  animate(0);
}

function createTransformParticles() {
  const count = 350;
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  
  // Custom arrays to hold state velocities
  const velocities = [];

  for (let i = 0; i < count; i++) {
    // Position inside a cylindrical/box shape in center
    positions[i * 3] = (Math.random() - 0.5) * 5;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 4;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 3;

    // Start with Sugarcane (Green)
    const baseColor = PARTICLE_STATES[0].color;
    colors[i * 3] = baseColor.r;
    colors[i * 3 + 1] = baseColor.g;
    colors[i * 3 + 2] = baseColor.b;

    sizes[i] = PARTICLE_STATES[0].size * (0.6 + Math.random() * 0.8);

    velocities.push({
      x: (Math.random() - 0.5) * 0.01,
      y: PARTICLE_STATES[0].speedY * (0.5 + Math.random()),
      z: (Math.random() - 0.5) * 0.01,
      noiseOffset: Math.random() * 100
    });
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  
  // Create textured look by drawing circular points
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(8, 8, 8, 0, Math.PI * 2);
  ctx.fill();
  const circleTexture = new THREE.CanvasTexture(canvas);

  const material = new THREE.PointsMaterial({
    size: 0.12,
    map: circleTexture,
    vertexColors: true,
    transparent: true,
    opacity: 0.6,
    blending: THREE.NormalBlending,
    depthWrite: false
  });

  particleSystem = new THREE.Points(geometry, material);
  scene.add(particleSystem);

  // Store velocities
  particleSystem.userData = { velocities, currentProgress: 0 };
}

function onWindowResize() {
  if (!container || !camera || !renderer) return;
  camera.aspect = container.clientWidth / container.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(container.clientWidth, container.clientHeight);
}

// Update particle attributes dynamically based on the scroll progress (0.0 to 1.0)
export function updateTransformScroll(progress) {
  if (!particleSystem) return;
  
  particleSystem.userData.currentProgress = progress;

  // Find surrounding stages
  // Stages: 0 (0.0), 1 (0.33), 2 (0.66), 3 (1.0)
  const scaledProgress = progress * 3; // 0 to 3
  const currentStage = Math.floor(scaledProgress);
  const nextStage = Math.min(currentStage + 1, 3);
  const ratio = scaledProgress - currentStage;

  const stateA = PARTICLE_STATES[currentStage];
  const stateB = PARTICLE_STATES[nextStage];

  // Interpolated properties
  const interpColor = new THREE.Color().copy(stateA.color).lerp(stateB.color, ratio);
  const interpSize = THREE.MathUtils.lerp(stateA.size, stateB.size, ratio);
  const interpSpeedY = THREE.MathUtils.lerp(stateA.speedY, stateB.speedY, ratio);
  const interpNoiseX = THREE.MathUtils.lerp(stateA.noiseX, stateB.noiseX, ratio);
  const interpNoiseZ = THREE.MathUtils.lerp(stateA.noiseZ, stateB.noiseZ, ratio);

  // Update sizes in material
  particleSystem.material.size = interpSize * 1.5;

  const colorAttr = particleSystem.geometry.attributes.color;
  const velocities = particleSystem.userData.velocities;

  for (let i = 0; i < velocities.length; i++) {
    // Blend color
    colorAttr.setXYZ(i, interpColor.r, interpColor.g, interpColor.b);

    // Update dynamic velocities
    velocities[i].y = interpSpeedY * (0.6 + Math.random() * 0.8);
    velocities[i].x = (Math.random() - 0.5) * interpNoiseX;
    velocities[i].z = (Math.random() - 0.5) * interpNoiseZ;
  }
  colorAttr.needsUpdate = true;
}

function setupScrollTriggerWebGL() {
  ScrollTrigger.create({
    trigger: '.drawer-transformation-wrap',
    scroller: '#drawer-process .drawer-content',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate: (self) => {
      const progress = self.progress;
      updateTransformScroll(progress);

      // Determine active stage
      // 4 stages: [0, 0.25], [0.25, 0.5], [0.5, 0.75], [0.75, 1.0]
      let activeStage = 0;
      if (progress > 0.25) activeStage = 1;
      if (progress > 0.5) activeStage = 2;
      if (progress > 0.75) activeStage = 3;

      // Update UI active classes
      updateTransformationUI(activeStage);
    }
  });
}

function setupScrollTriggerDOMOnly() {
  // Mobile fallback ScrollTrigger
  const stages = [0, 1, 2, 3];
  stages.forEach(stage => {
    ScrollTrigger.create({
      trigger: `.transformation-text-block[data-stage="${stage}"]`,
      scroller: '#drawer-process .drawer-content',
      start: 'top 70%',
      end: 'bottom 30%',
      onEnter: () => {
        updateTransformationUI(stage);
      },
      onEnterBack: () => {
        updateTransformationUI(stage);
      }
    });
  });
}

function updateTransformationUI(activeStage) {
  // Toggle Image visibility
  const imgs = document.querySelectorAll('.transformation-stage-img');
  imgs.forEach(img => {
    const stage = parseInt(img.getAttribute('data-stage'));
    if (stage === activeStage) {
      img.classList.add('active');
    } else {
      img.classList.remove('active');
    }
  });

  // Toggle Text visibility
  const textBlocks = document.querySelectorAll('.transformation-text-block');
  textBlocks.forEach(block => {
    const stage = parseInt(block.getAttribute('data-stage'));
    if (stage === activeStage) {
      block.classList.add('active');
    } else {
      block.classList.remove('active');
    }
  });
}

function animate(time) {
  animationFrameId = requestAnimationFrame(animate);

  const elapsed = time * 0.001;

  if (particleSystem) {
    const posAttr = particleSystem.geometry.attributes.position;
    const velocities = particleSystem.userData.velocities;
    const progress = particleSystem.userData.currentProgress;

    for (let i = 0; i < posAttr.count; i++) {
      let x = posAttr.getX(i);
      let y = posAttr.getY(i);
      let z = posAttr.getZ(i);
      const vel = velocities[i];

      // Update coordinates
      y += vel.y;
      x += vel.x + Math.sin(elapsed * 2.0 + vel.noiseOffset) * 0.002;
      z += vel.z + Math.cos(elapsed * 1.5 + vel.noiseOffset) * 0.002;

      // Bound checking and wrap
      // Wrap depends on direction
      if (vel.y > 0) { // Moving up (Heat/steam)
        if (y > 3) {
          y = -3;
          x = (Math.random() - 0.5) * 4;
        }
      } else { // Moving down (Cane juice/leaves)
        if (y < -3) {
          y = 3;
          x = (Math.random() - 0.5) * 4;
        }
      }

      if (x > 3.5) x = -3.5;
      if (x < -3.5) x = 3.5;
      if (z > 2) z = -2;
      if (z < -2) z = 2;

      posAttr.setXYZ(i, x, y, z);
    }
    posAttr.needsUpdate = true;

    // Rotate the whole system slightly for depth
    particleSystem.rotation.y = elapsed * 0.05;
    
    // Move the camera side to side on mouse/scroll
    camera.position.x = Math.sin(elapsed * 0.1) * 0.5;
  }

  renderer.render(scene, camera);
}

export function cleanupTransformation() {
  if (animationFrameId) cancelAnimationFrame(animationFrameId);
  window.removeEventListener('resize', onWindowResize);
  if (renderer && renderer.domElement && container) {
    container.removeChild(renderer.domElement);
  }
}
