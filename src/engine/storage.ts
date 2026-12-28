import type { LevelRank, LevelRecord } from '../types.ts';

const STORAGE_KEY = 'wavescape_progress_v1';

const RANK_ORDER: Record<LevelRank, number> = {
  C: 1,
  B: 2,
  A: 3,
  S: 4,
};

export function computeLevelRank(
  deaths: number,
  collected: number,
  totalCollectibles: number,
): LevelRank {
  const ratio = totalCollectibles > 0 ? collected / totalCollectibles : 1;
  if (deaths === 0 && ratio >= 0.8) return 'S';
  if (deaths <= 1 && ratio >= 0.6) return 'A';
  if (deaths <= 3) return 'B';
  return 'C';
}

export function loadProgress(): Record<string, LevelRecord> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, LevelRecord>;
    }
    return {};
  } catch {
    return {};
  }
}

export function saveLevelCompletion(
  levelId: string,
  elapsedSeconds: number,
  deaths: number,
  collected: number,
  totalCollectibles: number,
): Record<string, LevelRecord> {
  const all = loadProgress();
  const rank = computeLevelRank(deaths, collected, totalCollectibles);
  const existing = all[levelId];

  const updated: LevelRecord = existing
    ? {
        completed: true,
        bestRank:
          RANK_ORDER[rank] > RANK_ORDER[existing.bestRank]
            ? rank
            : existing.bestRank,
        bestTime: Math.min(existing.bestTime, elapsedSeconds),
        fewestDeaths: Math.min(existing.fewestDeaths, deaths),
        bestCollected: Math.max(existing.bestCollected, collected),
        totalCollectibles,
      }
    : {
        completed: true,
        bestRank: rank,
        bestTime: elapsedSeconds,
        fewestDeaths: deaths,
        bestCollected: collected,
        totalCollectibles,
      };

  all[levelId] = updated;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore private-mode storage quota errors
  }
  return all;
}
