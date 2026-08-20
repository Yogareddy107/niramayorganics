let canvas;
let ctx;
let animationFrameId;
let width, height;
let time = 0;

// Path variables
let pointGuntakal = { x: 0, y: 0 };
let pointTable = { x: 0, y: 0 };
let controlPoint = { x: 0, y: 0 };

export function initTopographicMap() {
  canvas = document.getElementById('js-topo-canvas');
  if (!canvas) return;

  ctx = canvas.getContext('2d');
  resizeCanvas();

  window.addEventListener('resize', onResize);

  animate();
}

function onResize() {
  resizeCanvas();
}

function resizeCanvas() {
  const rect = canvas.parentNode.getBoundingClientRect();
  width = rect.width;
  height = rect.height;
  
  // Set scale for high DPI displays
  const dpr = window.devicePixelRatio || 1;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.scale(dpr, dpr);

  // Position route points based on dynamic canvas sizing
  pointGuntakal = { x: width * 0.22, y: height * 0.65 };
  pointTable = { x: width * 0.78, y: height * 0.30 };
  controlPoint = { x: width * 0.5, y: height * 0.25 };
}

// Helper to draw a organic closed loop (contour)
function drawContour(centerX, centerY, baseRadius, rings, offsetVal) {
  ctx.beginPath();
  const segments = 100;
  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    
    // Create wave offsets for topographic shape
    const r1 = Math.sin(angle * 3 + offsetVal) * 15;
    const r2 = Math.cos(angle * 5 - offsetVal * 0.5) * 8;
    const r3 = Math.sin(angle * 2 + offsetVal * 0.7) * 20;
    
    const r = baseRadius + r1 + r2 + r3;
    
    const x = centerX + Math.cos(angle) * r;
    const y = centerY + Math.sin(angle) * r;
    
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.closePath();
  ctx.stroke();
}

function drawRoute() {
  // Draw the main curve
  ctx.strokeStyle = 'rgba(107, 53, 29, 0.25)'; // Jaggery Brown translucent
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(pointGuntakal.x, pointGuntakal.y);
  ctx.quadraticCurveTo(controlPoint.x, controlPoint.y, pointTable.x, pointTable.y);
  ctx.stroke();
  ctx.setLineDash([]); // Reset dash

  // Draw traveling pulse along the Bezier curve
  const pulseSpeed = 0.004;
  const t = (time * pulseSpeed) % 1.0;
  
  // Calculate Bezier coordinates at progress 't'
  const mt = 1 - t;
  const x = mt * mt * pointGuntakal.x + 2 * mt * t * controlPoint.x + t * t * pointTable.x;
  const y = mt * mt * pointGuntakal.y + 2 * mt * t * controlPoint.y + t * t * pointTable.y;

  // Draw pulse dot
  ctx.fillStyle = '#B86A2D'; // Caramel
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, Math.PI * 2);
  ctx.fill();

  // Glow ring
  ctx.strokeStyle = 'rgba(184, 106, 45, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, 8 + Math.sin(time * 0.08) * 3, 0, Math.PI * 2);
  ctx.stroke();
}

function animate() {
  animationFrameId = requestAnimationFrame(animate);
  time += 1;

  ctx.clearRect(0, 0, width, height);

  // Set line styling for contour lines
  ctx.strokeStyle = 'rgba(184, 106, 45, 0.18)'; // Thin warm caramel lines
  ctx.lineWidth = 1.0;

  // Draw concentric topographic lines centered at three centers to represent rolling terrain
  const offset = time * 0.0018;

  // Peak 1: near Guntakal
  const peak1X = width * 0.25;
  const peak1Y = height * 0.60;
  for (let r = 30; r < 280; r += 25) {
    drawContour(peak1X, peak1Y, r, 5, offset + r * 0.01);
  }

  // Peak 2: near right side
  const peak2X = width * 0.75;
  const peak2Y = height * 0.40;
  for (let r = 40; r < 240; r += 30) {
    drawContour(peak2X, peak2Y, r, 5, -offset + r * 0.015);
  }

  // Draw dynamic connecting route
  drawRoute();
}

export function cleanupTopographicMap() {
  if (animationFrameId) cancelAnimationFrame(animationFrameId);
  window.removeEventListener('resize', onResize);
}
