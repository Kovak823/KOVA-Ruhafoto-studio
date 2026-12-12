// Ruhadarabok: egy ruháról készült 3–5 fotó, szerepekkel (elöl, hátul, címke/anyag, hiba).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from './config.ts';

export type Role = 'front' | 'back' | 'label' | 'defect' | 'skip';
export const ROLES: { id: Role; label: string; hint: string }[] = [
  { id: 'front', label: 'Elöl', hint: 'ebből készül a borítókép (AI)' },
  { id: 'back', label: 'Hátul', hint: 'a valódi hátoldal (AI, az elölnézet stílusában)' },
  { id: 'label', label: 'Címke / anyag', hint: 'márka, anyagösszetétel – AI nélkül javítva; az anyagminta átvételéhez is' },
  { id: 'defect', label: 'Hiba', hint: 'folt, lyuk, kopás – AI nélkül, hűen' },
  { id: 'skip', label: 'Kihagy', hint: 'nem kerül a képsorba' },
];
export interface ItemPhoto { path: string; role: Role }
/** A „Végleges mappába” húzott kép: egy kész teszt-/végleges eredmény, amiből a végleges készül. */
export interface Pick { jobId: string; view: string; file: string; label: string; ai: boolean; src?: string; w: number; h: number }
export interface Item { id: string; name: string; photos: ItemPhoto[]; created: number; finalPicks?: Pick[]; listing?: Record<string, unknown> }

const FILE = path.join(DATA_DIR, 'items.json');
export const items: Item[] = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : [];
const save = () => fs.writeFileSync(FILE, JSON.stringify(items, null, 1));

/** Alapszerep a sorrend alapján: 1. elöl, 2. hátul, 3. címke, 4–5. hiba. */
export function defaultRoles(paths: string[]): ItemPhoto[] {
  const order: Role[] = ['front', 'back', 'label'];
  return paths.map((p, i) => ({ path: p, role: order[i] ?? 'defect' }));
}

export function createItem(name: string | undefined, photos: ItemPhoto[]): Item {
  const it: Item = {
    id: Date.now().toString(36) + crypto.randomBytes(2).toString('hex'),
    name: (name || '').trim() || `Ruha ${items.length + 1}`,
    photos, created: Date.now(),
  };
  items.push(it); save();
  return it;
}
export function updateItem(id: string, patch: { name?: string; photos?: ItemPhoto[]; finalPicks?: Pick[]; listing?: Record<string, unknown> }): Item | null {
  const it = items.find((x) => x.id === id);
  if (!it) return null;
  if (typeof patch.name === 'string' && patch.name.trim()) it.name = patch.name.trim();
  if (Array.isArray(patch.photos)) it.photos = patch.photos.filter((p) => p && typeof p.path === 'string' && ROLES.some((r) => r.id === p.role));
  if (Array.isArray(patch.finalPicks)) it.finalPicks = patch.finalPicks;
  if (patch.listing && typeof patch.listing === 'object') it.listing = patch.listing;
  save();
  return it;
}
export function deleteItem(id: string) {
  const i = items.findIndex((x) => x.id === id);
  if (i >= 0) { items.splice(i, 1); save(); }
}
