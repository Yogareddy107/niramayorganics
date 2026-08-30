import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

import { initHeroThree, updateHeroScroll, cleanupHeroThree } from './three-hero';
import { initTransformation, cleanupTransformation } from './transformation';
import { initRevealThree, updateRevealScroll, cleanupRevealThree } from './three-reveal';
import { initTopographicMap, cleanupTopographicMap } from './topographic-map';

gsap.registerPlugin(ScrollTrigger);

let lenis;
const isReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let activeDrawer = null;

document.addEventListener('DOMContentLoaded', () => {
  // 1. Initialize Smooth Scrolling with Lenis
  initSmoothScroll();

  // 2. Custom Cursor (only for desktop / non-touch)
  if (!isReducedMotion && window.innerWidth >= 768) {
    initCustomCursor();
  }

  // 3. Mobile Navigation Menu
  initMobileMenu();

  // 4. Drawer Mechanics
  initDrawerMechanics();

  // 5. WebGL and Canvas Animations (if reduced motion is not preferred)
  if (!isReducedMotion) {
    initHeroThree();
    initTransformation();
    initRevealThree();
    initTopographicMap();

    // Bind WebGL Scroll updates
    setupWebGLScrollBinds();
  } else {
    // If reduced motion is preferred, suspend canvases and set appropriate fallbacks
    document.querySelectorAll('.webgl-container, .topographic-canvas, .reveal-webgl-bg, .transformation-canvas-overlay').forEach(el => {
      el.style.display = 'none';
    });
    // Make silhouettes static fallback visible
    const fallback = document.querySelector('.reveal-silhouette-fallback');
    if (fallback) fallback.style.opacity = '0.3';
  }

  // 6. General GSAP Scroll Triggers
  initScrollAnimations();

  // 7. Navigation dark/light theme switching based on section colors
  setupNavbarThemeToggler();

  // 8. Interactive Sugarcane Divider scroll snaps
  initSugarcaneDividers();

  // 9. Hide Loader once assets are ready
  hidePreloader();
});

// Smooth Scrolling Setup
function initSmoothScroll() {
  lenis = new Lenis({
    duration: 0.9,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
    wheelMultiplier: 1.3,
    touchMultiplier: 1.8,
    infinite: false,
  });

  function raf(time) {
    lenis.raf(time);
    requestAnimationFrame(raf);
  }
  requestAnimationFrame(raf);

  // Link GSAP ScrollTrigger to Lenis scroll
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => {
    lenis.raf(time * 1000);
  });
  gsap.ticker.lagSmoothing(0);

  // Smooth scroll links on homepage
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function(e) {
      e.preventDefault();
      const targetId = this.getAttribute('href');
      if (targetId === '#') return;
      
      const targetElement = document.querySelector(targetId);
      if (targetElement) {
        lenis.scrollTo(targetElement);
      }
    });
  });

  // Hero Discover scroll down trigger (scrolls to Reveal section)
  const scrollDown = document.getElementById('js-scroll-down');
  if (scrollDown) {
    scrollDown.addEventListener('click', () => {
      lenis.scrollTo('#reveal');
    });
  }
}

// Custom Cursor Setup
function initCustomCursor() {
  const cursor = document.getElementById('js-cursor');
  const cursorRing = document.getElementById('js-cursor-ring');
  
  if (!cursor || !cursorRing) return;

  let mouseX = 0, mouseY = 0;
  let cursorX = 0, cursorY = 0;
  let ringX = 0, ringY = 0;

  window.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
  });

  // Smooth cursor follow loop
  function tick() {
    cursorX += (mouseX - cursorX) * 0.25;
    cursorY += (mouseY - cursorY) * 0.25;
    
    ringX += (mouseX - ringX) * 0.12;
    ringY += (mouseY - ringY) * 0.12;

    cursor.style.left = `${cursorX}px`;
    cursor.style.top = `${cursorY}px`;

    cursorRing.style.left = `${ringX}px`;
    cursorRing.style.top = `${ringY}px`;

    requestAnimationFrame(tick);
  }
  tick();

  // Add interactive classes when hovering links, buttons or branding elements
  document.addEventListener('mouseover', (e) => {
    const target = e.target;
    if (target && (target.classList.contains('interactive-element') || target.tagName === 'A' || target.tagName === 'BUTTON' || target.closest('.interactive-element'))) {
      document.body.classList.add('hover-interactive');
    }
  });

  document.addEventListener('mouseout', (e) => {
    const target = e.target;
    if (target && (target.classList.contains('interactive-element') || target.tagName === 'A' || target.tagName === 'BUTTON' || target.closest('.interactive-element'))) {
      document.body.classList.remove('hover-interactive');
    }
  });
}

// Mobile Menu Navigation Setup
function initMobileMenu() {
  const menuToggle = document.getElementById('js-menu-toggle');
  const mobileOverlay = document.getElementById('js-mobile-overlay');
  
  if (!menuToggle || !mobileOverlay) return;

  menuToggle.addEventListener('click', () => {
    const isOpen = menuToggle.classList.toggle('open');
    mobileOverlay.classList.toggle('open', isOpen);
    
    if (isOpen) {
      document.documentElement.classList.add('scroll-lock');
      document.body.classList.add('scroll-lock');
      if (lenis) lenis.stop();
    } else {
      document.documentElement.classList.remove('scroll-lock');
      document.body.classList.remove('scroll-lock');
      if (lenis) lenis.start();
    }
  });
}

// Editorial Drawer Mechanics
function initDrawerMechanics() {
  const triggers = document.querySelectorAll('[data-drawer]');
  const closeBtns = document.querySelectorAll('.drawer-close');
  const logo = document.getElementById('js-logo');

  triggers.forEach(trigger => {
    trigger.addEventListener('click', () => {
      const drawerId = trigger.getAttribute('data-drawer');
      openDrawer(drawerId);
    });
  });

  closeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      closeActiveDrawer();
    });
  });

  // Close active drawer on logo click
  if (logo) {
    logo.addEventListener('click', (e) => {
      if (activeDrawer) {
        e.preventDefault();
        closeActiveDrawer();
      }
    });
  }

  // Close active drawer on Escape key press
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeDrawer) {
      closeActiveDrawer();
    }
  });
}

function openDrawer(drawerId) {
  const drawer = document.getElementById(`drawer-${drawerId}`);
  if (!drawer) return;

  // If there's an active drawer open, close it first
  if (activeDrawer) {
    closeActiveDrawer(() => openDrawer(drawerId));
    return;
  }

  // Close mobile hamburger menu if open
  const menuToggle = document.getElementById('js-menu-toggle');
  const mobileOverlay = document.getElementById('js-mobile-overlay');
  if (menuToggle && menuToggle.classList.contains('open')) {
    menuToggle.classList.remove('open');
    mobileOverlay.classList.remove('open');
  }

  activeDrawer = drawer;
  document.documentElement.classList.add('scroll-lock');
  document.body.classList.add('scroll-lock');
  if (lenis) lenis.stop();

  // Reset drawer scroll offset to top
  const content = drawer.querySelector('.drawer-content');
  if (content) content.scrollTop = 0;

  // Slide in drawer using GSAP
  gsap.killTweensOf(drawer);
  const tl = gsap.timeline({
    onComplete: () => {
      // Force ScrollTrigger update to align animations/canvases inside drawer
      ScrollTrigger.refresh();
    }
  });

  tl.to(drawer, {
    x: '0%',
    duration: 0.75,
    ease: 'power3.out'
  });

  // Animate drawer internal elements sequentially
  const animTargets = drawer.querySelectorAll('.drawer-body-wrap > *');
  tl.from(animTargets, {
    y: 35,
    opacity: 0,
    duration: 0.7,
    stagger: 0.08,
    ease: 'power3.out'
  }, '-=0.45');
}

function closeActiveDrawer(callback = null) {
  if (!activeDrawer) return;

  const drawer = activeDrawer;
  activeDrawer = null;

  // Slide out drawer using GSAP
  gsap.killTweensOf(drawer);
  gsap.to(drawer, {
    x: '100%',
    duration: 0.55,
    ease: 'power3.in',
    onComplete: () => {
      document.documentElement.classList.remove('scroll-lock');
      document.body.classList.remove('scroll-lock');
      if (lenis) lenis.start();
      
      if (callback) callback();
    }
  });
}

// Scroll updates for Three.js shaders & variables
function setupWebGLScrollBinds() {
  // Reveal Section Spotlight Sweep
  ScrollTrigger.create({
    trigger: '#reveal',
    start: 'top bottom',
    end: 'bottom top',
    scrub: true,
    onUpdate: (self) => {
      updateRevealScroll(self.progress);
    }
  });
}

// Global scroll animations (Navbar and triggers)
function initScrollAnimations() {
  // 1. Navbar Solidify on Scroll
  ScrollTrigger.create({
    start: 'top -50px',
    onEnter: () => document.getElementById('js-nav').classList.add('scrolled'),
    onLeaveBack: () => document.getElementById('js-nav').classList.remove('scrolled'),
  });
}

// Navbar and Cursor Dark Theme triggers
function setupNavbarThemeToggler() {
  document.querySelectorAll('.dark-section').forEach(section => {
    ScrollTrigger.create({
      trigger: section,
      start: 'top 80px', // Detect when dark section hits bottom of navbar
      end: 'bottom 80px',
      onEnter: () => {
        document.getElementById('js-nav').classList.add('nav-dark-section');
        document.body.classList.add('in-dark-section');
      },
      onLeave: () => {
        document.getElementById('js-nav').classList.remove('nav-dark-section');
        document.body.classList.remove('in-dark-section');
      },
      onEnterBack: () => {
        document.getElementById('js-nav').classList.add('nav-dark-section');
        document.body.classList.add('in-dark-section');
      },
      onLeaveBack: () => {
        document.getElementById('js-nav').classList.remove('nav-dark-section');
        document.body.classList.remove('in-dark-section');
      }
    });
  });
}

// Preloader concealment
function hidePreloader() {
  const loader = document.getElementById('js-loader');
  if (!loader) return;

  // Let loading animation run, then fade it out
  setTimeout(() => {
    loader.classList.add('loaded');
    
    // Animate Hero typography once loaded
    gsap.from('.hero-content .label-uppercase, .hero-title, .hero-subtitle, .hero-ctas', {
      y: 30,
      opacity: 0,
      duration: 1.2,
      stagger: 0.15,
      ease: 'power3.out',
      delay: 0.5
    });
  }, 2200);
}

// Interactive Sugarcane Divider Break Animation on Scroll
function initSugarcaneDividers() {
  document.querySelectorAll('.sugarcane-divider').forEach((divider) => {
    const left = divider.querySelector('.cane-left');
    const right = divider.querySelector('.cane-right');
    const glow = divider.querySelector('.cane-glow');
    const droplet = divider.querySelector('.cane-droplet');

    if (!left || !right) return;

    // Splitting/cracking sugarcane timeline triggered by scroll progress
    gsap.timeline({
      scrollTrigger: {
        trigger: divider,
        start: 'top bottom', // When bottom of viewport reaches top of divider
        end: 'bottom top',   // When top of viewport leaves bottom of divider
        scrub: true,
      }
    })
    // 0% -> 50% (middle of screen): break open (left pivots up-left, right pivots down-right)
    .to(left, { svgOrigin: '0 30', x: -35, rotation: -1.5, ease: 'power1.out' })
    .to(right, { svgOrigin: '1200 30', x: 35, rotation: -1.5, ease: 'power1.out' }, 0)
    .to(glow, { scale: 1.8, opacity: 0.95, ease: 'power1.out' }, 0)
    .to(droplet, { y: 22, opacity: 0.85, ease: 'power1.out' }, 0)
    
    // 50% -> 100% (exits viewport): join back together
    .to(left, { svgOrigin: '0 30', x: 0, rotation: 0, ease: 'power1.in' })
    .to(right, { svgOrigin: '1200 30', x: 0, rotation: 0, ease: 'power1.in' }, '>=')
    .to(glow, { scale: 0, opacity: 0, ease: 'power1.in' }, '<')
    .to(droplet, { y: -10, opacity: 0, ease: 'power1.in' }, '<');
  });
}
