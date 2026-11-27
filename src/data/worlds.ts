import type { WorldId } from '../core/types';

export interface WorldDef {
  id: WorldId;
  name: string;
  /** Phrase d'introduction affichée à l'entrée du monde. */
  intro: string;
  /** Mécanique principale (affichée sur la carte). */
  mechanic: string;
  /** Bascule manuelle autorisée par défaut dans ce monde. */
  swap: boolean;
  /** Clé de l'illustration de fond. */
  art: string;
  palette: {
    /** Fond lointain (repli si l'illustration manque). */
    sky: [string, string];
    /** Blocs pleins. */
    solid: string;
    solidEdge: string;
    /** Lumière d'accent du monde. */
    accent: string;
  };
}

export const WORLDS: WorldDef[] = [
  {
    id: 1,
    name: "L'Atelier des Rouages",
    intro: "Tout en bas de l'Horloge-Monde, les rouages se sont arrêtés. Tic se remonte et commence à grimper.",
    mechanic: 'Sauts, murs et pointes',
    swap: false,
    art: 'monde1',
    palette: { sky: ['#1a1830', '#3a2a24'], solid: '#5b4636', solidEdge: '#d9a441', accent: '#ffb547' },
  },
  {
    id: 2,
    name: "Le Beffroi d'Ambre",
    intro: "Au beffroi, le jour et la nuit se disputent les pierres. Une bascule, et les blocs changent de camp.",
    mechanic: 'La Bascule Ambre / Azur',
    swap: true,
    art: 'monde2',
    palette: { sky: ['#3b2340', '#e0875a'], solid: '#6a4a52', solidEdge: '#f2c27b', accent: '#ffb547' },
  },
  {
    id: 3,
    name: 'Les Serres suspendues',
    intro: 'Les fleurs de cuivre ont poussé de travers. Elles renvoient tout ce qui tombe vers le ciel.',
    mechanic: 'Fleurs-ressorts',
    swap: true,
    art: 'monde3',
    palette: { sky: ['#0f2a2c', '#2f6b5a'], solid: '#3d5a4a', solidEdge: '#8fe3b0', accent: '#6ff0c0' },
  },
  {
    id: 4,
    name: 'La Fonderie',
    intro: 'Ici, le métal refroidit mal. Les passerelles se fendent dès qu’on y pose une patte.',
    mechanic: 'Passerelles friables',
    swap: true,
    art: 'monde4',
    palette: { sky: ['#1f0e10', '#6b2416'], solid: '#5a3530', solidEdge: '#ff8a4c', accent: '#ff7a3d' },
  },
  {
    id: 5,
    name: 'Les Aqueducs de Lune',
    intro: "Des chariots de pierre glissent le long des aqueducs. Il faut sauter au bon moment.",
    mechanic: 'Plateformes mobiles',
    swap: true,
    art: 'monde5',
    palette: { sky: ['#0b1a33', '#24497a'], solid: '#3c4c66', solidEdge: '#9cc8ff', accent: '#7fd4ff' },
  },
  {
    id: 6,
    name: 'Le Carillon',
    intro: 'Les cloches battent la mesure. Ici, ce n’est plus toi qui décides de la bascule.',
    mechanic: 'Bascule au rythme du carillon',
    swap: false,
    art: 'monde6',
    palette: { sky: ['#1d1030', '#5a2a6e'], solid: '#4a3560', solidEdge: '#e2a8ff', accent: '#d77bff' },
  },
  {
    id: 7,
    name: "L'Observatoire des Vents",
    intro: "Au sommet ouvert de la tour, les courants d'air portent Tic, ou le jettent dans le vide.",
    mechanic: "Courants d'air",
    swap: true,
    art: 'monde7',
    palette: { sky: ['#071226', '#173a5a'], solid: '#2f4660', solidEdge: '#7ff0e6', accent: '#5ee6d6' },
  },
  {
    id: 8,
    name: 'Le Grand Cadran',
    intro: "Le cadran attend sa dernière pièce. Tout ce que Tic a appris, il va en avoir besoin.",
    mechanic: 'Tout à la fois',
    swap: true,
    art: 'monde8',
    palette: { sky: ['#2a2238', '#c98a4a'], solid: '#5e5068', solidEdge: '#ffe1a0', accent: '#ffd27a' },
  },
];

export function worldById(id: number): WorldDef {
  const w = WORLDS.find((x) => x.id === id);
  if (!w) throw new Error(`Monde inconnu : ${id}`);
  return w;
}
