export type NoteColorKey =
  | 'obsidian'
  | 'cyanNight'
  | 'peachDusk'
  | 'deepTeal'
  | 'warmAmber'
  | 'midnightSlate'
  | 'velvetCoral'
  | 'carbon';

export interface ChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

export interface NoteAttachment {
  id: string;
  type: 'image' | 'drawing' | 'audio';
  dataUrl: string;
  name?: string;
  duration?: number;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  isChecklist: boolean;
  checklist: ChecklistItem[];
  color: NoteColorKey;
  pinned: boolean;
  archived: boolean;
  trashed: boolean;
  trashedAt?: number;
  labels: string[];
  reminder?: string; // ISO datetime string
  attachments: NoteAttachment[];
  locked: boolean;
  order: number;
  createdAt: number;
  updatedAt: number;
}

export type SidebarView =
  | { type: 'notes' }
  | { type: 'reminders' }
  | { type: 'label'; label: string }
  | { type: 'archive' }
  | { type: 'trash' };

export type NoteFilterType = 'all' | 'checklist' | 'attachments' | 'reminders' | 'locked';

export type LayoutMode = 'grid' | 'list';

export interface UndoToastState {
  message: string;
  actionLabel?: string;
  onUndo?: () => void;
}
