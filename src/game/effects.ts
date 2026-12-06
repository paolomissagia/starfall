/**
 * Purely visual effects: particles, floating text and rings, impact scars,
 * screen shake and flash. The engine triggers them; the renderer draws them.
 * Nothing here affects the rules of the game.
 */

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  drag: number;
}

export interface Floater {
  kind: 'text' | 'ring';
  x: number;
  y: number;
  life: number;
  max: number;
  text?: string;
  color: string;
}

export interface Scar {
  x: number;
  life: number;
}

export class Effects {
  particles: Particle[] = [];
  floaters: Floater[] = [];
  scars: Scar[] = [];
  shake = 0;
  flash = 0;

  update(dt: number): void {
    for (const p of this.particles) {
      p.life -= dt;
      p.vx *= 1 - p.drag * dt;
      p.vy *= 1 - p.drag * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floaters) {
      f.life -= dt;
      if (f.kind === 'text') f.y -= 40 * dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    for (const s of this.scars) s.life -= dt;
    this.scars = this.scars.filter((s) => s.life > 0);
    this.shake = Math.max(0, this.shake - dt * 30);
    this.flash = Math.max(0, this.flash - dt * 1.8);
  }

  /** Particles flying out from (x, y). `bias` < 0 pushes them upwards. */
  burst(x: number, y: number, count: number, colors: readonly string[], speed: number, bias = 0): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.25 + Math.random() * 0.75);
      const max = 0.5 + Math.random() * 0.7;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v + bias * Math.abs(Math.sin(angle)) * v,
        life: max,
        max,
        size: 1.5 + Math.random() * 3.5,
        color: colors[i % colors.length],
        drag: 2.6,
      });
    }
  }

  /** Exhaust drifting up from the top edge of a falling rock (about 32 particles a second). */
  trail(x: number, top: number, width: number, dt: number, colors: readonly string[]): void {
    const expected = 32 * dt;
    const n = Math.floor(expected) + (Math.random() < expected % 1 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const max = 0.35 + Math.random() * 0.4;
      this.particles.push({
        x: x + (Math.random() - 0.5) * width * 0.8,
        y: top + 4,
        vx: (Math.random() - 0.5) * 20,
        vy: -30 - Math.random() * 40,
        life: max,
        max,
        size: 1.5 + Math.random() * 2.5,
        color: colors[Math.floor(Math.random() * colors.length)],
        drag: 1.5,
      });
    }
  }

  ring(x: number, y: number, seconds: number, color: string): void {
    this.floaters.push({ kind: 'ring', x, y, life: seconds, max: seconds, color });
  }

  text(x: number, y: number, text: string, color: string): void {
    this.floaters.push({ kind: 'text', x, y, life: 1, max: 1, text, color });
  }

  impact(x: number): void {
    this.scars.push({ x, life: 6 });
    this.shake = 16;
    this.flash = 1;
  }
}
