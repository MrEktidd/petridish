import {parseGenome, type Genome} from './sim/genome.ts';
import type {WorldState} from './sim/state.ts';

export interface Specimen { id: string; name: string; genome: Genome }

export function readPreference<T>(key: string, fallback: T): T {
  try { return {...fallback, ...JSON.parse(localStorage.getItem('petridish.' + key) ?? '{}')}; } catch { return fallback; }
}
export function savePreference(key: string, value: unknown) {
  try { localStorage.setItem('petridish.' + key, JSON.stringify(value)); } catch { /* private mode */ }
}

export function specimens(): Specimen[] {
  try {
    return (JSON.parse(localStorage.getItem('petridish.specimens') ?? '[]') as Specimen[]).filter(s => parseGenome(s.genome));
  } catch { return []; }
}
export const saveSpecimens = (list: Specimen[]) => savePreference('specimens', list);

export const encodeGenome = (name: string, genome: Genome) => btoa(encodeURIComponent(JSON.stringify({name, genome})));
export function decodeGenome(code: string): Specimen | null {
  try {
    const v = JSON.parse(decodeURIComponent(atob(code.trim().replace(/^.*#creature=/, ''))));
    const genome = parseGenome(v.genome);
    return genome ? {id: crypto.randomUUID(), name: String(v.name).slice(0, 40), genome} : null;
  } catch { return null; }
}

const open = () => new Promise<IDBDatabase>((resolve, reject) => {
  const r = indexedDB.open('petridish', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('dish');
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
});
async function request<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>) {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction('dish', mode), r = run(tx.objectStore('dish'));
    tx.oncomplete = () => { db.close(); resolve(r.result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}
export const saveDish = (state: WorldState) => request('readwrite', s => s.put({version: 1, state}, 'current'));
export async function loadDish(): Promise<WorldState | null> {
  try {
    const saved = await request('readonly', s => s.get('current'));
    return saved?.version === 1 ? saved.state : null;
  } catch { return null; }
}
