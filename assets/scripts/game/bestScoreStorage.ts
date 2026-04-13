import { sys } from 'cc';

const DEFAULT_KEY = 'dunk_hit_best_v1';

/** Локальный рекорд: тонкая обёртка над `localStorage` с безопасным разбором. */
export class BestScoreStorage {
  constructor(private readonly key: string = DEFAULT_KEY) {}

  read(): number {
    try {
      const raw = sys.localStorage.getItem(this.key);
      const n = raw ? parseInt(raw, 10) : 0;
      return Number.isNaN(n) ? 0 : n;
    } catch {
      return 0;
    }
  }

  write(best: number): void {
    try {
      sys.localStorage.setItem(this.key, String(best));
    } catch {
      /* ignore quota / privacy mode */
    }
  }
}
