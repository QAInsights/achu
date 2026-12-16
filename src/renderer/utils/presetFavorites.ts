import { platformPresets, type PlatformPreset } from '../platformPresetsData';
import { getUserDefault, updateUserDefault } from './storageUtils';

export const FAVORITE_PRESETS_KEY = 'favoritePresets';

export function presetKey(p: PlatformPreset): string {
  return `${p.platform} - ${p.name}`;
}

const knownPresetKeys = new Set(platformPresets.map(presetKey));

export function getFavoritePresetKeys(): string[] {
  const saved = getUserDefault<unknown>(FAVORITE_PRESETS_KEY, []);
  if (!Array.isArray(saved)) return [];

  return [...new Set(saved.filter((key): key is string =>
    typeof key === 'string' && knownPresetKeys.has(key)
  ))];
}

export function toggleFavoritePreset(key: string): string[] {
  const favorites = getFavoritePresetKeys();
  const next = favorites.includes(key)
    ? favorites.filter((favorite) => favorite !== key)
    : knownPresetKeys.has(key) ? [...favorites, key] : favorites;
  updateUserDefault(FAVORITE_PRESETS_KEY, next);
  return next;
}
