import React, { useEffect, useRef } from 'react';
import { Rarity } from '../types/game';

export type EffectKind = 'confetti' | 'fireworks' | 'rainbow_burst' | 'sparks';

interface EffectEvent {
  kind: EffectKind;
  intensity?: number;
}

type Listener = (ev: EffectEvent) => void;
const listeners = new Set<Listener>();

export function triggerEffect(kind: EffectKind, intensity = 1) {
  listeners.forEach((fn) => fn({ kind, intensity }));
}

export function triggerRarityEffect(rarity: Rarity) {
  if (rarity === 'TRUE TIP') {
    triggerEffect('rainbow_burst', 1.5);
    window.setTimeout(() => triggerEffect('fireworks', 1.3), 240);
  } else if (rarity === 'хайлайт из яиц') {
    triggerEffect('fireworks', 1.3);
    window.setTimeout(() => triggerEffect('confetti', 1.1), 180);
  } else if (rarity === 'лтн' || rarity === 'крутой') {
    triggerEffect('fireworks', 1.0);
  } else {
    triggerEffect('confetti', 0.9);
  }
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
  gravity: number;
  drag: number;
  rotation: number;
  vRot: number;
  shape: 'rect' | 'circle' | 'star';
}

const CONFETTI_COLORS = [
  '#3B82F6',
  '#22D3EE',
  '#F59E0B',
  '#22C55E',
  '#A855F7',
  '#EC4899',
  '#FFFFFF',
];

const FIREWORK_PALETTES = [
  ['#60A5FA', '#22D3EE', '#FFFFFF'],
  ['#FBBF24', '#F97316', '#FEF08A'],
  ['#A855F7', '#EC4899', '#38BDF8'],
  ['#4ADE80', '#22D3EE', '#A7F3D0'],
];

const RAINBOW_COLORS = [
  '#FF4D4D',
  '#FFB84D',
  '#F9F871',
  '#4ADE80',
  '#38BDF8',
  '#A855F7',
  '#EC4899',
];

export const CelebrationEffects: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const spawnBurst = (ev: EffectEvent) => {
      const w = canvas.width;
      const h = canvas.height;
      const scale = ev.intensity ?? 1;

      if (ev.kind === 'confetti') {
        const count = Math.round(90 * scale);
        for (let i = 0; i < count; i++) {
          const fromLeft = i % 2 === 0;
          particlesRef.current.push({
            x: fromLeft ? w * (0.15 + Math.random() * 0.25) : w * (0.6 + Math.random() * 0.25),
            y: h * (0.35 + Math.random() * 0.25),
            vx: (fromLeft ? 1 : -1) * (2 + Math.random() * 7) + (Math.random() - 0.5) * 4,
            vy: -(6 + Math.random() * 10),
            size: 5 + Math.random() * 6,
            color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
            alpha: 1,
            decay: 0.008 + Math.random() * 0.006,
            gravity: 0.22,
            drag: 0.985,
            rotation: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.24,
            shape: 'rect',
          });
        }
      } else if (ev.kind === 'fireworks') {
        const bursts = Math.round(3 * scale);
        for (let b = 0; b < bursts; b++) {
          const cx = w * (0.2 + Math.random() * 0.6);
          const cy = h * (0.18 + Math.random() * 0.32);
          const palette = FIREWORK_PALETTES[Math.floor(Math.random() * FIREWORK_PALETTES.length)];
          const count = 52;
          for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.12;
            const speed = 2.5 + Math.random() * 6.5;
            particlesRef.current.push({
              x: cx,
              y: cy,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              size: 2.5 + Math.random() * 3.5,
              color: palette[Math.floor(Math.random() * palette.length)],
              alpha: 1,
              decay: 0.014 + Math.random() * 0.01,
              gravity: 0.09,
              drag: 0.96,
              rotation: 0,
              vRot: 0,
              shape: 'circle',
            });
          }
        }
      } else if (ev.kind === 'rainbow_burst') {
        const cx = w * 0.5;
        const cy = h * 0.42;
        const count = 110;
        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 3 + Math.random() * 11;
          particlesRef.current.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 2,
            size: 4 + Math.random() * 6,
            color: RAINBOW_COLORS[i % RAINBOW_COLORS.length],
            alpha: 1,
            decay: 0.01 + Math.random() * 0.008,
            gravity: 0.14,
            drag: 0.97,
            rotation: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.2,
            shape: i % 3 === 0 ? 'star' : 'rect',
          });
        }
      } else if (ev.kind === 'sparks') {
        const cx = w * 0.5;
        const cy = h * 0.32;
        for (let i = 0; i < 22; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 1.5 + Math.random() * 4;
          particlesRef.current.push({
            x: cx + (Math.random() - 0.5) * 140,
            y: cy + (Math.random() - 0.5) * 40,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: 2 + Math.random() * 2.5,
            color: i % 2 === 0 ? '#38BDF8' : '#60A5FA',
            alpha: 0.9,
            decay: 0.025 + Math.random() * 0.015,
            gravity: 0.05,
            drag: 0.96,
            rotation: 0,
            vRot: 0,
            shape: 'circle',
          });
        }
      }
    };

    listeners.add(spawnBurst);

    const renderLoop = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const list = particlesRef.current;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vRot;
        p.alpha -= p.decay;

        if (p.alpha <= 0) {
          list.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'star') {
          ctx.beginPath();
          for (let s = 0; s < 5; s++) {
            const outerAngle = (s * 2 * Math.PI) / 5 - Math.PI / 2;
            const innerAngle = outerAngle + Math.PI / 5;
            if (s === 0) {
              ctx.moveTo(Math.cos(outerAngle) * p.size, Math.sin(outerAngle) * p.size);
            } else {
              ctx.lineTo(Math.cos(outerAngle) * p.size, Math.sin(outerAngle) * p.size);
            }
            ctx.lineTo(
              Math.cos(innerAngle) * (p.size * 0.45),
              Math.sin(innerAngle) * (p.size * 0.45)
            );
          }
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
        }
        ctx.restore();
      }

      rafRef.current = requestAnimationFrame(renderLoop);
    };

    rafRef.current = requestAnimationFrame(renderLoop);

    return () => {
      listeners.delete(spawnBurst);
      window.removeEventListener('resize', resize);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 z-50 pointer-events-none"
      aria-hidden="true"
    />
  );
};
