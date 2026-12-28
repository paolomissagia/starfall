import { colors } from '../ui/theme';

/** Colours used inside the game canvas (engine effects and the renderer). */
export const palette = {
  // Sky
  skyTop: colors.bg,
  skyMid: '#0d0f2b',
  skyBottom: '#241a45',
  star: '#dce4ff',
  // Planet
  surfaceTop: '#2fb3a3',
  surfaceMid: '#1d6f7a',
  surfaceBottom: '#123049',
  atmosphereInner: 'rgba(90,220,255,0.45)',
  atmosphereEdge: 'rgba(90,160,255,0.18)',
  atmosphereOuter: 'rgba(90,160,255,0)',
  continent: '#a0e6aa',
  horizon: '#aaf5ff',
  scarOuter: '#8c3228',
  scarInner: '#ff8c50',
  // Rocks
  rockTop: '#776459',
  rockBottom: '#3b2f2b',
  crater: '#191210',
  rimCalm: [255, 178, 92] as const,
  rimDanger: [255, 72, 60] as const,
  rimRevealed: [79, 214, 196] as const,
  flameTip: 'rgba(255,120,60,0)',
  flameBase: 'rgba(255,150,80,0.55)',
  text: '#fff8ef',
  textRevealed: '#d9fff8',
  revealLabel: '#9ff0e4',
  revealBar: colors.teal,
  textShadow: '#000000',
  // Effects
  hit: ['#ffd27a', '#ff9d4d', '#fff3d6', '#8c7a70'],
  hitRing: '#ffd27a',
  points: '#ffe3a3',
  impact: ['#ff6b5a', '#ffb36b', '#ffe6c2', '#6d5d55'],
  impactRing: colors.danger,
  impactFlash: '#ff463c',
  trail: ['#ffb15c', '#ff7a45'],
};
