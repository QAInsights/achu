import { beforeEach, describe, expect, it } from 'vitest';
import {
  FAVORITE_PRESETS_KEY,
  getFavoritePresetKeys,
  toggleFavoritePreset,
} from '../src/renderer/utils/presetFavorites';

const STORAGE_KEY = 'snapframe-user-defaults';
const YOUTUBE_KEY = 'YouTube - Video Thumbnail';
const INSTAGRAM_KEY = 'Instagram - Stories & Reels';

describe('presetFavorites', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('persists favorite additions and removals', () => {
    expect(toggleFavoritePreset(YOUTUBE_KEY)).toEqual([YOUTUBE_KEY]);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).favoritePresets).toEqual([YOUTUBE_KEY]);

    expect(toggleFavoritePreset(YOUTUBE_KEY)).toEqual([]);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).favoritePresets).toEqual([]);
  });

  it('ignores invalid stored values and preserves other user defaults', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      [FAVORITE_PRESETS_KEY]: 'not-an-array',
      padding: 38,
    }));
    expect(getFavoritePresetKeys()).toEqual([]);

    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      [FAVORITE_PRESETS_KEY]: [YOUTUBE_KEY, 5, YOUTUBE_KEY, 'Unknown - Preset', null],
      padding: 38,
    }));
    expect(getFavoritePresetKeys()).toEqual([YOUTUBE_KEY]);

    expect(toggleFavoritePreset(INSTAGRAM_KEY)).toEqual([YOUTUBE_KEY, INSTAGRAM_KEY]);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual({
      [FAVORITE_PRESETS_KEY]: [YOUTUBE_KEY, INSTAGRAM_KEY],
      padding: 38,
    });
  });
});
