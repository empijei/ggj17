import type {
  EndlessRecord,
  GhostSample,
  LevelRank,
  LevelRecord,
  UserSettings,
} from '../types.ts';

const PROGRESS_KEY = 'wavescape_progress_v1';
const ENDLESS_KEY = 'wavescape_endless_v1';
const SETTINGS_KEY = 'wavescape_settings_v1';

const RANK_ORDER: Record<LevelRank, number> = {
  C: 1,
  B: 2,
  A: 3,
  S: 4,
};

export const DEFAULT_SETTINGS: UserSettings = {
  masterVolume: 0.72,
  musicVolume: 0.78,
  sfxVolume: 0.92,
  reducedMotion: false,
  assistSpeed: 1.0,
  showGhost: true,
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
    const raw = localStorage.getItem(PROGRESS_KEY);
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
  ghostTrace?: GhostSample[],
): Record<string, LevelRecord> {
  const all = loadProgress();
  const rank = computeLevelRank(deaths, collected, totalCollectibles);
  const existing = all[levelId];

  const isBetterGhost =
    !existing ||
    !existing.bestGhost ||
    RANK_ORDER[rank] > RANK_ORDER[existing.bestRank] ||
    (RANK_ORDER[rank] === RANK_ORDER[existing.bestRank] &&
      elapsedSeconds < existing.bestTime);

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
        bestGhost:
          isBetterGhost && ghostTrace && ghostTrace.length > 2
            ? ghostTrace
            : existing.bestGhost,
      }
    : {
        completed: true,
        bestRank: rank,
        bestTime: elapsedSeconds,
        fewestDeaths: deaths,
        bestCollected: collected,
        totalCollectibles,
        bestGhost: ghostTrace && ghostTrace.length > 2 ? ghostTrace : undefined,
      };

  all[levelId] = updated;
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota errors
  }
  return all;
}

export function loadEndlessRecord(): EndlessRecord {
  try {
    const raw = localStorage.getItem(ENDLESS_KEY);
    if (!raw) return { bestDistance: 0, bestScore: 0 };
    const parsed = JSON.parse(raw) as Partial<EndlessRecord>;
    return {
      bestDistance: parsed.bestDistance ?? 0,
      bestScore: parsed.bestScore ?? 0,
      dailyDate: parsed.dailyDate,
      dailyBestScore: parsed.dailyBestScore,
      dailyBestDistance: parsed.dailyBestDistance,
    };
  } catch {
    return { bestDistance: 0, bestScore: 0 };
  }
}

export function saveEndlessRun(
  distance: number,
  score: number,
  dailyDate?: string,
): EndlessRecord {
  const rec = loadEndlessRecord();
  rec.bestDistance = Math.max(rec.bestDistance, Math.floor(distance));
  rec.bestScore = Math.max(rec.bestScore, Math.floor(score));

  if (dailyDate) {
    if (rec.dailyDate === dailyDate) {
      rec.dailyBestScore = Math.max(rec.dailyBestScore ?? 0, Math.floor(score));
      rec.dailyBestDistance = Math.max(
        rec.dailyBestDistance ?? 0,
        Math.floor(distance),
      );
    } else {
      rec.dailyDate = dailyDate;
      rec.dailyBestScore = Math.floor(score);
      rec.dailyBestDistance = Math.floor(distance);
    }
  }

  try {
    localStorage.setItem(ENDLESS_KEY, JSON.stringify(rec));
  } catch {
    // Ignore storage quota errors
  }
  return rec;
}

export function loadSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return {
      masterVolume: parsed.masterVolume ?? DEFAULT_SETTINGS.masterVolume,
      musicVolume: parsed.musicVolume ?? DEFAULT_SETTINGS.musicVolume,
      sfxVolume: parsed.sfxVolume ?? DEFAULT_SETTINGS.sfxVolume,
      reducedMotion: Boolean(parsed.reducedMotion),
      assistSpeed: parsed.assistSpeed ?? DEFAULT_SETTINGS.assistSpeed,
      showGhost: parsed.showGhost ?? DEFAULT_SETTINGS.showGhost,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: UserSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}
