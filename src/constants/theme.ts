import { Note, NoteColorKey } from '../types/note';

export interface NoteColorTheme {
  key: NoteColorKey;
  label: string;
  bg: string;
  border: string;
  hoverBorder: string;
  swatch: string;
}

export const NOTE_COLORS: Record<NoteColorKey, NoteColorTheme> = {
  obsidian: {
    key: 'obsidian',
    label: 'Nero Assoluto',
    bg: '#0B0D11',
    border: '#1E2530',
    hoverBorder: 'rgba(0, 240, 255, 0.65)',
    swatch: '#0B0D11',
  },
  cyanNight: {
    key: 'cyanNight',
    label: 'Notte Ciano',
    bg: '#041920',
    border: '#0B4657',
    hoverBorder: 'rgba(0, 240, 255, 0.85)',
    swatch: '#00B8CC',
  },
  peachDusk: {
    key: 'peachDusk',
    label: 'Pesca Intenso',
    bg: '#1F0F08',
    border: '#572814',
    hoverBorder: 'rgba(255, 138, 76, 0.85)',
    swatch: '#FF8A4C',
  },
  deepTeal: {
    key: 'deepTeal',
    label: 'Acqua Scura',
    bg: '#051B19',
    border: '#0E4843',
    hoverBorder: 'rgba(46, 242, 201, 0.8)',
    swatch: '#17A697',
  },
  warmAmber: {
    key: 'warmAmber',
    label: 'Albicocca',
    bg: '#1F1507',
    border: '#573A12',
    hoverBorder: 'rgba(255, 173, 84, 0.85)',
    swatch: '#F59E3D',
  },
  midnightSlate: {
    key: 'midnightSlate',
    label: 'Ciano Elettrico',
    bg: '#081224',
    border: '#173663',
    hoverBorder: 'rgba(56, 224, 255, 0.8)',
    swatch: '#1E70B8',
  },
  velvetCoral: {
    key: 'velvetCoral',
    label: 'Corallo Pesca',
    bg: '#220C10',
    border: '#5C1E2A',
    hoverBorder: 'rgba(255, 118, 92, 0.85)',
    swatch: '#E85C4F',
  },
  carbon: {
    key: 'carbon',
    label: 'Grafite',
    bg: '#121318',
    border: '#2B303D',
    hoverBorder: 'rgba(255, 155, 102, 0.7)',
    swatch: '#2D3342',
  },
};

export const NOTE_COLOR_LIST: NoteColorTheme[] = Object.values(NOTE_COLORS);

export const DEFAULT_LABELS: string[] = [
  'Lavoro',
  'Personale',
  'Idee',
  'Spesa',
  'Viaggi',
];

const now = Date.now();
const tomorrowMorning = new Date(now + 24 * 60 * 60 * 1000);
tomorrowMorning.setHours(9, 30, 0, 0);

const inThreeHours = new Date(now + 3 * 60 * 60 * 1000);
inThreeHours.setMinutes(0, 0, 0);

export const INITIAL_NOTES: Note[] = [
  {
    id: 'note-welcome-1',
    title: 'Benvenuto in Ray D Notes',
    content:
      'Obiettivi chiave per superare **Google Keep** con un flusso pulito e zero attrito:\n\n- Supporto **Markdown** nativo con anteprima istantanea\n- Liste interattive con riordino e completamento rapido\n- Disegni a mano libera su tela nera con inchiostro *ciano* e *pesca*\n- Dettatura vocale e note protette da PIN\n\n> La semplicità è la caratteristica più difficile da progettare.',
    isChecklist: false,
    checklist: [],
    color: 'cyanNight',
    pinned: true,
    archived: false,
    trashed: false,
    labels: ['Lavoro', 'Idee'],
    reminder: inThreeHours.toISOString(),
    attachments: [],
    locked: false,
    order: 0,
    createdAt: now - 1000 * 60 * 180,
    updatedAt: now - 1000 * 60 * 25,
  },
  {
    id: 'note-checklist-2',
    title: 'Lista della spesa weekend',
    content: '',
    isChecklist: true,
    checklist: [
      { id: 'c1', text: 'Caffè in grani monorigine', checked: false },
      { id: 'c2', text: 'Pane a lievitazione naturale', checked: false },
      { id: 'c3', text: 'Avocado e pomodorini datterini', checked: false },
      { id: 'c4', text: 'Latte di avena barista', checked: true },
      { id: 'c5', text: 'Olio extravergine nuovo', checked: true },
    ],
    color: 'peachDusk',
    pinned: true,
    archived: false,
    trashed: false,
    labels: ['Spesa', 'Personale'],
    attachments: [],
    locked: false,
    order: 1,
    createdAt: now - 1000 * 60 * 420,
    updatedAt: now - 1000 * 60 * 60,
  },
  {
    id: 'note-travel-3',
    title: 'Weekend a Lisbona — Itinerario',
    content:
      '### Giorno 1\nPasseggiata tra **Alfama** e il Miradouro de Santa Luzia al tramonto.\n\n### Giorno 2\n- Colazione da *Fábrica da Nata*\n- Tram 28 presto la mattina\n- Cena di pesce a Cais do Sodré\n\nRicordare di prenotare il biglietto del treno per Sintra.',
    isChecklist: false,
    checklist: [],
    color: 'obsidian',
    pinned: false,
    archived: false,
    trashed: false,
    labels: ['Viaggi', 'Personale'],
    reminder: tomorrowMorning.toISOString(),
    attachments: [],
    locked: false,
    order: 2,
    createdAt: now - 1000 * 60 * 900,
    updatedAt: now - 1000 * 60 * 120,
  },
  {
    id: 'note-sprint-4',
    title: 'Revisione Design System',
    content: '',
    isChecklist: true,
    checklist: [
      { id: 's1', text: 'Verificare contrasto WCAG AA su sfondo nero', checked: true },
      { id: 's2', text: 'Ottimizzare griglia masonry su tablet e desktop', checked: true },
      { id: 's3', text: 'Testare esportazione Markdown e backup JSON', checked: false },
      { id: 's4', text: 'Aggiungere scorciatoie da tastiera (/ e N)', checked: false },
    ],
    color: 'midnightSlate',
    pinned: false,
    archived: false,
    trashed: false,
    labels: ['Lavoro'],
    attachments: [],
    locked: false,
    order: 3,
    createdAt: now - 1000 * 60 * 1500,
    updatedAt: now - 1000 * 60 * 300,
  },
  {
    id: 'note-private-5',
    title: 'Codici Wi-Fi e Appunti Riservati',
    content:
      'Studio principale: `Fibra-Studio-5G`\nChiave backup cassette: armadietto corridoio B.\nPIN predefinito per sbloccare le note protette in questa demo: **1234** (puoi cambiarlo in qualsiasi momento).',
    isChecklist: false,
    checklist: [],
    color: 'velvetCoral',
    pinned: false,
    archived: false,
    trashed: false,
    labels: ['Personale'],
    attachments: [],
    locked: true,
    order: 4,
    createdAt: now - 1000 * 60 * 2200,
    updatedAt: now - 1000 * 60 * 500,
  },
  {
    id: 'note-reading-6',
    title: 'Libri e articoli da approfondire',
    content:
      '1. *The Design of Everyday Things* — Don Norman\n2. *Make Time* — Jake Knapp & John Zeratsky\n3. Articolo sui sistemi di note local-first e sincronizzazione offline',
    isChecklist: false,
    checklist: [],
    color: 'deepTeal',
    pinned: false,
    archived: false,
    trashed: false,
    labels: ['Idee'],
    attachments: [],
    locked: false,
    order: 5,
    createdAt: now - 1000 * 60 * 3600,
    updatedAt: now - 1000 * 60 * 800,
  },
];
