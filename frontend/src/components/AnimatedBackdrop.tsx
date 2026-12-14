import React, { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  vRot: number;
  depth: number;
  scale: number;
  spriteIndex: number;
  alpha: number;
}

type SpriteKind = 'leaf' | 'cherry' | 'orb';

interface SpriteSpec {
  kind: SpriteKind;
  color: string;
  blurPx: number;
  baseSize: number;
}

const SPRITE_SPECS: SpriteSpec[] = [
  { kind: 'leaf', color: 'rgba(27, 67, 50, 0.22)', blurPx: 12, baseSize: 130 },
  { kind: 'leaf', color: 'rgba(82, 183, 136, 0.20)', blurPx: 14, baseSize: 120 },
  { kind: 'cherry', color: 'rgba(212, 163, 115, 0.22)', blurPx: 11, baseSize: 96 },
  { kind: 'cherry', color: 'rgba(239, 68, 68, 0.10)', blurPx: 15, baseSize: 100 },
  { kind: 'orb', color: 'rgba(27, 67, 50, 0.12)', blurPx: 18, baseSize: 150 },
];

function createBlurredSprite(spec: SpriteSpec): HTMLCanvasElement {
  const pad = spec.blurPx * 2 + 12;
  const size = spec.baseSize + pad * 2;
  const offscreen = document.createElement('canvas');
  offscreen.width = size;
  offscreen.height = size;
  const octx = offscreen.getContext('2d');
  if (!octx) return offscreen;

  octx.save();
  if ('filter' in octx) {
    octx.filter = `blur(${spec.blurPx}px)`;
  }
  octx.translate(size / 2, size / 2);
  octx.fillStyle = spec.color;

  if (spec.kind === 'leaf') {
    const r = spec.baseSize * 0.42;
    octx.beginPath();
    octx.moveTo(-r, 0);
    octx.quadraticCurveTo(-r * 0.2, -r * 0.78, r, 0);
    octx.quadraticCurveTo(-r * 0.2, r * 0.78, -r, 0);
    octx.closePath();
    octx.fill();
  } else if (spec.kind === 'cherry') {
    const r = spec.baseSize * 0.26;
    octx.beginPath();
    octx.ellipse(-r * 0.55, r * 0.15, r * 0.72, r * 0.85, -0.25, 0, Math.PI * 2);
    octx.fill();
    octx.beginPath();
    octx.ellipse(r * 0.55, -r * 0.15, r * 0.68, r * 0.8, 0.2, 0, Math.PI * 2);
    octx.fill();
  } else {
    const r = spec.baseSize * 0.36;
    octx.beginPath();
    octx.arc(0, 0, r, 0, Math.PI * 2);
    octx.fill();
  }

  octx.restore();
  return offscreen;
}

/**
 * Fixed full-viewport canvas backdrop rendering pre-baked soft-focus botanical
 * particles at 0.5x resolution, capped at 30fps, pausing on hidden tabs,
 * and respecting prefers-reduced-motion.
 */
export const AnimatedBackdrop: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const sprites = SPRITE_SPECS.map(createBlurredSprite);
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;

    const SCALE = 0.5;
    const FRAME_INTERVAL_MS = 1000 / 30;

    let width = Math.max(1, Math.floor(window.innerWidth * SCALE));
    let height = Math.max(1, Math.floor(window.innerHeight * SCALE));
    canvas.width = width;
    canvas.height = height;

    const particleCount = 16;
    const particles: Particle[] = Array.from({ length: particleCount }, (_, i) => {
      const depth = 0.35 + (i % 4) * 0.22;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.24 * depth,
        vy: (-0.12 - Math.random() * 0.18) * depth,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.004,
        depth,
        scale: (0.45 + Math.random() * 0.55) * SCALE,
        spriteIndex: i % sprites.length,
        alpha: 0.55 + depth * 0.35,
      };
    });

    const mouseTarget = { x: 0, y: 0 };
    const mouseCurrent = { x: 0, y: 0 };

    const handleResize = () => {
      width = Math.max(1, Math.floor(window.innerWidth * SCALE));
      height = Math.max(1, Math.floor(window.innerHeight * SCALE));
      canvas.width = width;
      canvas.height = height;
      if (reducedMotion) {
        drawFrame(false);
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (reducedMotion) return;
      mouseTarget.x = e.clientX / Math.max(1, window.innerWidth) - 0.5;
      mouseTarget.y = e.clientY / Math.max(1, window.innerHeight) - 0.5;
    };

    function drawFrame(advance: boolean) {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      if (advance) {
        mouseCurrent.x += (mouseTarget.x - mouseCurrent.x) * 0.06;
        mouseCurrent.y += (mouseTarget.y - mouseCurrent.y) * 0.06;
      }

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const sprite = sprites[p.spriteIndex];

        if (advance) {
          p.x += p.vx;
          p.y += p.vy;
          p.rotation += p.vRot;

          const margin = sprite.width * p.scale * 0.6;
          if (p.x < -margin) p.x = width + margin;
          else if (p.x > width + margin) p.x = -margin;
          if (p.y < -margin) p.y = height + margin;
          else if (p.y > height + margin) p.y = -margin;
        }

        const parallaxX = mouseCurrent.x * 26 * p.depth;
        const parallaxY = mouseCurrent.y * 20 * p.depth;

        const drawW = sprite.width * p.scale;
        const drawH = sprite.height * p.scale;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x + parallaxX, p.y + parallaxY);
        ctx.rotate(p.rotation);
        ctx.drawImage(sprite, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
      }
    }

    let rafId: number | null = null;
    let lastTick = 0;
    let isPaused = document.hidden;

    const loop = (now: number) => {
      if (isPaused || reducedMotion) {
        rafId = null;
        return;
      }
      if (now - lastTick >= FRAME_INTERVAL_MS) {
        lastTick = now;
        drawFrame(true);
      }
      rafId = requestAnimationFrame(loop);
    };

    const startLoop = () => {
      if (!reducedMotion && !isPaused && rafId === null) {
        lastTick = performance.now();
        rafId = requestAnimationFrame(loop);
      }
    };

    const handleVisibility = () => {
      isPaused = document.hidden;
      if (isPaused && rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      } else if (!isPaused) {
        startLoop();
      }
    };

    const handleMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      if (reducedMotion) {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        drawFrame(false);
      } else {
        startLoop();
      }
    };

    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);
    motionQuery.addEventListener('change', handleMotionChange);

    drawFrame(false);
    if (!reducedMotion && !isPaused) {
      startLoop();
    }

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('visibilitychange', handleVisibility);
      motionQuery.removeEventListener('change', handleMotionChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
    />
  );
};
