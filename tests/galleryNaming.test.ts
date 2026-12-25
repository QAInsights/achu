import { describe, it, expect } from 'vitest';
import {
  buildAchuDocumentName,
  buildAchuGalleryFilename,
  formatAchuTimestamp,
  getAchuProjectStem,
  isGalleryProjectFile,
  isGallerySourceFile,
  toSafeExportStem,
} from '../src/shared/galleryNaming';

describe('galleryNaming', () => {
  const fixedDate = new Date('2026-06-14T22:39:00.123Z');

  it('formats achu timestamp', () => {
    expect(formatAchuTimestamp(fixedDate)).toMatch(/^\d{4}-\d{2}-\d{2}-\d{6}-\d{3}$/);
  });

  it('builds document name without extension', () => {
    expect(buildAchuDocumentName(fixedDate)).toMatch(/^achu-\d{4}-\d{2}-\d{2}-\d{6}-\d{3}$/);
  });

  it('builds gallery filename with extension', () => {
    expect(buildAchuGalleryFilename('png', fixedDate)).toMatch(/^achu-.*\.png$/);
    expect(buildAchuGalleryFilename('jpeg', fixedDate)).toMatch(/\.jpg$/);
  });

  it('extracts stem from export, project, and source filenames', () => {
    expect(getAchuProjectStem('achu-2026-06-14-223900-123.png')).toBe('achu-2026-06-14-223900-123');
    expect(getAchuProjectStem('achu-2026-06-14-223900-123.achu.json')).toBe('achu-2026-06-14-223900-123');
    expect(getAchuProjectStem('achu-2026-06-14-223900-123-source.png')).toBe('achu-2026-06-14-223900-123');
    expect(getAchuProjectStem('/home/user/gallery/achu-2026-06-14-223900-123.jpg')).toBe('achu-2026-06-14-223900-123');
  });

  it('detects source and project files', () => {
    expect(isGallerySourceFile('achu-2026-06-14-223900-123-source.png')).toBe(true);
    expect(isGallerySourceFile('achu-2026-06-14-223900-123.png')).toBe(false);
    expect(isGalleryProjectFile('achu-2026-06-14-223900-123.achu.json')).toBe(true);
  });

  describe('toSafeExportStem', () => {
    it('keeps a plain document name', () => {
      expect(toSafeExportStem('achu-2026-06-14-223900-123')).toBe('achu-2026-06-14-223900-123');
    });

    it('returns the fallback when empty or missing', () => {
      expect(toSafeExportStem(undefined)).toBe('achu-export');
      expect(toSafeExportStem(null)).toBe('achu-export');
      expect(toSafeExportStem('')).toBe('achu-export');
      expect(toSafeExportStem('   ')).toBe('achu-export');
    });

    it('drops path components so a hostile name cannot traverse', () => {
      expect(toSafeExportStem('..\\..\\evil')).toBe('evil');
      expect(toSafeExportStem('/etc/passwd')).toBe('passwd');
      expect(toSafeExportStem('C:\\tmp\\shot')).toBe('shot');
    });

    it('strips characters Windows and macOS reject in filenames', () => {
      expect(toSafeExportStem('shot?:*')).toBe('shot');
      expect(toSafeExportStem('a<b>c|d"e')).toBe('abcde');
    });

    it('falls back when nothing survives sanitizing', () => {
      expect(toSafeExportStem('???')).toBe('achu-export');
      expect(toSafeExportStem('...')).toBe('achu-export');
    });

    it('caps the stem length', () => {
      expect(toSafeExportStem('x'.repeat(500))).toHaveLength(100);
    });
  });
});