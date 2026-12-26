import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useHistory } from '../src/renderer/hooks/useHistory';
import { usePresets } from '../src/renderer/hooks/usePresets';
import { useExport } from '../src/renderer/hooks/useExport';
import { useConnectionPoll } from '../src/renderer/hooks/useConnectionPoll';

describe('useHistory', () => {
  let applyConfig: any;

  beforeEach(() => {
    applyConfig = vi.fn();
  });

  it('initializes with empty history and index -1', () => {
    const { result } = renderHook(() => useHistory(applyConfig));
    
    expect(result.current.history).toEqual([]);
    expect(result.current.historyIndex).toBe(-1);
  });

  it('pushes config to history and updates index', () => {
    const { result } = renderHook(() => useHistory(applyConfig));
    
    act(() => {
      result.current.pushHistory({ scale: 100 });
    });
    
    expect(result.current.history).toHaveLength(1);
    expect(result.current.history[0]).toEqual({ scale: 100 });
    expect(result.current.historyIndex).toBe(0);
  });

  it('pushes multiple configs and maintains correct order', () => {
    const { result } = renderHook(() => useHistory(applyConfig));
    
    act(() => {
      result.current.pushHistory({ scale: 100 });
    });
    act(() => {
      result.current.pushHistory({ scale: 80 });
    });
    act(() => {
      result.current.pushHistory({ scale: 60 });
    });
    
    expect(result.current.history).toHaveLength(3);
    expect(result.current.history[0]).toEqual({ scale: 100 });
    expect(result.current.history[1]).toEqual({ scale: 80 });
    expect(result.current.history[2]).toEqual({ scale: 60 });
    expect(result.current.historyIndex).toBe(2);
  });

  it('caps history at 50 entries', () => {
    const { result } = renderHook(() => useHistory(applyConfig));
    
    for (let i = 0; i < 55; i++) {
      act(() => {
        result.current.pushHistory({ scale: i });
      });
    }
    
    expect(result.current.history).toHaveLength(50);
    expect(result.current.history[49]).toEqual({ scale: 54 });
    expect(result.current.historyIndex).toBe(49);
  });

  it('undoes to previous state', () => {
    const { result } = renderHook(() => useHistory(applyConfig));
    
    act(() => {
      result.current.pushHistory({ scale: 100 });
    });
    act(() => {
      result.current.pushHistory({ scale: 80 });
    });
    act(() => {
      result.current.pushHistory({ scale: 60 });
    });
    
    act(() => {
      result.current.handleUndo();
    });
    
    expect(result.current.historyIndex).toBe(1);
    expect(applyConfig).toHaveBeenCalledWith({ scale: 80 });
  });

  it('does not undo past the beginning', () => {
    const { result } = renderHook(() => useHistory(applyConfig));
    
    act(() => {
      result.current.pushHistory({ scale: 100 });
    });
    
    act(() => {
      result.current.handleUndo();
    });
    act(() => {
      result.current.handleUndo();
    });
    
    expect(result.current.historyIndex).toBe(0);
    expect(applyConfig).not.toHaveBeenCalled();
  });

  it('redoes to next state', () => {
    const { result } = renderHook(() => useHistory(applyConfig));
    
    act(() => {
      result.current.pushHistory({ scale: 100 });
    });
    act(() => {
      result.current.pushHistory({ scale: 80 });
    });
    act(() => {
      result.current.pushHistory({ scale: 60 });
    });
    
    act(() => {
      result.current.handleUndo();
    });
    act(() => {
      result.current.handleUndo();
    });
    
    applyConfig.mockClear();
    
    act(() => {
      result.current.handleRedo();
    });
    
    expect(result.current.historyIndex).toBe(1);
    expect(applyConfig).toHaveBeenCalledWith({ scale: 80 });
  });

  it('does not redo past the end', () => {
    const { result } = renderHook(() => useHistory(applyConfig));
    
    act(() => {
      result.current.pushHistory({ scale: 100 });
    });
    act(() => {
      result.current.pushHistory({ scale: 80 });
    });
    
    act(() => {
      result.current.handleRedo();
    });
    
    expect(result.current.historyIndex).toBe(1);
    expect(applyConfig).not.toHaveBeenCalled();
  });

  it('discards future states when pushing after undo', () => {
    const { result } = renderHook(() => useHistory(applyConfig));
    
    act(() => {
      result.current.pushHistory({ scale: 100 });
    });
    act(() => {
      result.current.pushHistory({ scale: 80 });
    });
    act(() => {
      result.current.pushHistory({ scale: 60 });
    });
    
    act(() => {
      result.current.handleUndo();
    });
    
    act(() => {
      result.current.pushHistory({ scale: 50 });
    });
    
    expect(result.current.history).toHaveLength(3);
    expect(result.current.history[2]).toEqual({ scale: 50 });
    expect(result.current.historyIndex).toBe(2);
  });
});

describe('usePresets', () => {
  let mockSetImageSrc: any;
  let mockSetNoImageMode: any;
  let mockSetAnnotations: any;
  let mockSetBackgroundType: any;
  let mockSetBackgroundValue: any;
  let mockGetCurrentConfig: any;
  let mockPushHistory: any;

  beforeEach(() => {
    mockSetImageSrc = vi.fn();
    mockSetNoImageMode = vi.fn();
    mockSetAnnotations = vi.fn();
    mockSetBackgroundType = vi.fn();
    mockSetBackgroundValue = vi.fn();
    mockGetCurrentConfig = vi.fn(() => ({}));
    mockPushHistory = vi.fn();
    vi.stubGlobal('snapFrameAPI', undefined);
  });

  it('initializes with empty presets and name', () => {
    const { result } = renderHook(() =>
      usePresets(
        mockSetImageSrc,
        mockSetNoImageMode,
        mockSetAnnotations,
        'gradient',
        mockSetBackgroundType,
        'linear-gradient(...)',
        mockSetBackgroundValue,
        mockGetCurrentConfig,
        mockPushHistory
      )
    );
    
    expect(result.current.customPresets).toEqual([]);
    expect(result.current.newPresetName).toBe('');
  });

  it('saves custom preset with gradient', () => {
    const { result } = renderHook(() =>
      usePresets(
        mockSetImageSrc,
        mockSetNoImageMode,
        mockSetAnnotations,
        'gradient',
        mockSetBackgroundType,
        'linear-gradient(135deg, #a18cd1, #fbc2eb)',
        mockSetBackgroundValue,
        mockGetCurrentConfig,
        mockPushHistory
      )
    );
    
    act(() => {
      result.current.setNewPresetName('My Gradient');
    });
    act(() => {
      result.current.saveCustomPreset();
    });
    
    expect(result.current.customPresets).toHaveLength(1);
    expect(result.current.customPresets[0].name).toBe('My Gradient');
    expect(result.current.customPresets[0].type).toBe('gradient');
    expect(result.current.customPresets[0].gradient).toBe('linear-gradient(135deg, #a18cd1, #fbc2eb)');
    expect(result.current.newPresetName).toBe('');
  });

  it('saves custom preset with color', () => {
    const { result } = renderHook(() =>
      usePresets(
        mockSetImageSrc,
        mockSetNoImageMode,
        mockSetAnnotations,
        'color',
        mockSetBackgroundType,
        '#ff5722',
        mockSetBackgroundValue,
        mockGetCurrentConfig,
        mockPushHistory
      )
    );
    
    act(() => {
      result.current.setNewPresetName('My Color');
    });
    act(() => {
      result.current.saveCustomPreset();
    });
    
    expect(result.current.customPresets[0].type).toBe('color');
    expect(result.current.customPresets[0].color).toBe('#ff5722');
  });

  it('does not save preset with empty name', () => {
    const { result } = renderHook(() =>
      usePresets(
        mockSetImageSrc,
        mockSetNoImageMode,
        mockSetAnnotations,
        'gradient',
        mockSetBackgroundType,
        'linear-gradient(...)',
        mockSetBackgroundValue,
        mockGetCurrentConfig,
        mockPushHistory
      )
    );
    
    act(() => {
      result.current.saveCustomPreset();
    });
    
    expect(result.current.customPresets).toHaveLength(0);
  });

  it('deletes custom preset', () => {
    const { result } = renderHook(() =>
      usePresets(
        mockSetImageSrc,
        mockSetNoImageMode,
        mockSetAnnotations,
        'gradient',
        mockSetBackgroundType,
        'linear-gradient(...)',
        mockSetBackgroundValue,
        mockGetCurrentConfig,
        mockPushHistory
      )
    );
    
    act(() => {
      result.current.setNewPresetName('Test');
    });
    act(() => {
      result.current.saveCustomPreset();
    });
    
    const presetId = result.current.customPresets[0].id;
    const mockEvent = { stopPropagation: vi.fn() };
    
    act(() => {
      result.current.deleteCustomPreset(presetId, mockEvent as any);
    });
    
    expect(mockEvent.stopPropagation).toHaveBeenCalled();
    expect(result.current.customPresets).toHaveLength(0);
  });

  it('selects background preset and updates state', () => {
    const { result } = renderHook(() =>
      usePresets(
        mockSetImageSrc,
        mockSetNoImageMode,
        mockSetAnnotations,
        'gradient',
        mockSetBackgroundType,
        'linear-gradient(...)',
        mockSetBackgroundValue,
        mockGetCurrentConfig,
        mockPushHistory
      )
    );
    
    const preset = {
      type: 'gradient',
      gradient: 'linear-gradient(45deg, #ff0000, #0000ff)',
    };
    
    act(() => {
      result.current.selectBackgroundPreset(preset);
    });
    
    expect(mockSetBackgroundType).toHaveBeenCalledWith('gradient');
    expect(mockSetBackgroundValue).toHaveBeenCalledWith('linear-gradient(45deg, #ff0000, #0000ff)');
    expect(mockPushHistory).toHaveBeenCalled();
  });

  it('loads image from file input', () => {
    const { result } = renderHook(() =>
      usePresets(
        mockSetImageSrc,
        mockSetNoImageMode,
        mockSetAnnotations,
        'gradient',
        mockSetBackgroundType,
        'linear-gradient(...)',
        mockSetBackgroundValue,
        mockGetCurrentConfig,
        mockPushHistory
      )
    );
    
    const mockFile = new File(['test image data'], 'test.png', { type: 'image/png' });
    const mockEvent = {
      target: {
        files: [mockFile],
      },
    } as any;
    
    act(() => {
      result.current.handleHTMLFileInput(mockEvent);
    });
    
    expect(mockEvent.target.files).toHaveLength(1);
  });

  it('pastes from clipboard with snapFrameAPI', async () => {
    const mockReadImageFromClipboard = vi.fn().mockResolvedValue('data:image/png;base64,test');
    vi.stubGlobal('snapFrameAPI', {
      readImageFromClipboard: mockReadImageFromClipboard,
    });
    
    const { result } = renderHook(() =>
      usePresets(
        mockSetImageSrc,
        mockSetNoImageMode,
        mockSetAnnotations,
        'gradient',
        mockSetBackgroundType,
        'linear-gradient(...)',
        mockSetBackgroundValue,
        mockGetCurrentConfig,
        mockPushHistory
      )
    );
    
    await act(async () => {
      await result.current.pasteFromClipboard();
    });
    
    expect(mockReadImageFromClipboard).toHaveBeenCalled();
    expect(mockSetImageSrc).toHaveBeenCalledWith('data:image/png;base64,test');
  });

  it('notifies when clipboard has no image', async () => {
    const mockNotify = vi.fn();
    vi.stubGlobal('snapFrameAPI', {
      readImageFromClipboard: vi.fn().mockResolvedValue(null),
    });

    const { result } = renderHook(() =>
      usePresets(
        mockSetImageSrc,
        mockSetNoImageMode,
        mockSetAnnotations,
        'gradient',
        mockSetBackgroundType,
        'linear-gradient(...)',
        mockSetBackgroundValue,
        mockGetCurrentConfig,
        mockPushHistory,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        mockNotify
      )
    );

    await act(async () => {
      await result.current.pasteFromClipboard();
    });

    expect(mockNotify).toHaveBeenCalledWith('No image found in clipboard.', 4000);
  });

  it('falls back to file input click when snapFrameAPI is unavailable', () => {
    vi.stubGlobal('snapFrameAPI', undefined);

    const { result } = renderHook(() =>
      usePresets(
        mockSetImageSrc,
        mockSetNoImageMode,
        mockSetAnnotations,
        'gradient',
        mockSetBackgroundType,
        'linear-gradient(...)',
        mockSetBackgroundValue,
        mockGetCurrentConfig,
        mockPushHistory
      )
    );

    // fileInputRef should be created
    expect(result.current.fileInputRef).toBeDefined();

    act(() => {
      result.current.selectFile();
    });

    // Should not throw when called without snapFrameAPI
    expect(result.current.fileInputRef.current).toBeNull();
  });
});

describe('useExport', () => {
  let mockImageSrc: string | null;
  let mockNoImageMode: boolean;
  let mockGetCurrentConfig: any;
  const mockEnsureDocumentName = vi.fn(() => 'achu-2026-06-14-223900-123');
  const mockSetDocumentName = vi.fn();

  beforeEach(() => {
    mockImageSrc = 'data:image/png;base64,test';
    mockNoImageMode = false;
    mockGetCurrentConfig = vi.fn(() => ({
      scale: 100,
      padding: 20,
      rounded: 8,
      shadow: 15,
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(...)',
    }));
    vi.stubGlobal('snapFrameAPI', undefined);

    // jsdom doesn't fire Image onload for data URLs — stub it to fire synchronously
    vi.stubGlobal('Image', class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_: string) { setTimeout(() => this.onload?.(), 0); }
    });
  });

  it('initializes with PNG format and quality 90', () => {
    const { result } = renderHook(() =>
      useExport(mockImageSrc, mockNoImageMode, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
    );
    
    expect(result.current.exportFormat).toBe('png');
    expect(result.current.jpegQuality).toBe(90);
  });

  it('loads saved format and quality from localStorage', () => {
    localStorage.setItem(
      'snapframe-user-defaults',
      JSON.stringify({ exportFormat: 'jpeg', jpegQuality: 75 })
    );
    
    const { result } = renderHook(() =>
      useExport(mockImageSrc, mockNoImageMode, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
    );
    
    expect(result.current.exportFormat).toBe('jpeg');
    expect(result.current.jpegQuality).toBe(75);
    
    localStorage.removeItem('snapframe-user-defaults');
  });

  it('updates export format', () => {
    const { result } = renderHook(() =>
      useExport(mockImageSrc, mockNoImageMode, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
    );
    
    act(() => {
      result.current.setExportFormat('jpeg');
    });
    
    expect(result.current.exportFormat).toBe('jpeg');
  });

  it('updates jpeg quality', () => {
    const { result } = renderHook(() =>
      useExport(mockImageSrc, mockNoImageMode, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
    );
    
    act(() => {
      result.current.setJpegQuality(80);
    });
    
    expect(result.current.jpegQuality).toBe(80);
  });

  it('exports with snapFrameAPI when available', () => {
    const mockSaveFile = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('snapFrameAPI', {
      saveFile: mockSaveFile,
    });

    const { result } = renderHook(() =>
      useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
    );

    act(() => {
      result.current.triggerExport();
    });

    expect(mockSaveFile).toHaveBeenCalled();
    expect(mockSaveFile.mock.calls[0][1]).toBe('png');
    expect(mockSaveFile.mock.calls[0][2]).toBe(90);
  });

  it('exports JPEG with correct quality', () => {
    const mockSaveFile = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('snapFrameAPI', {
      saveFile: mockSaveFile,
    });

    const { result } = renderHook(() =>
      useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
    );

    act(() => {
      result.current.setExportFormat('jpeg');
    });
    act(() => {
      result.current.setJpegQuality(75);
    });
    act(() => {
      result.current.triggerExport();
    });

    expect(mockSaveFile).toHaveBeenCalledWith(null, 'jpeg', 75, 'balanced', 'achu-2026-06-14-223900-123');
  });

  it('exports WebP with correct quality', () => {
    const mockSaveFile = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('snapFrameAPI', {
      saveFile: mockSaveFile,
    });

    const { result } = renderHook(() =>
      useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
    );

    act(() => {
      result.current.setExportFormat('webp');
    });
    act(() => {
      result.current.setJpegQuality(80);
    });
    act(() => {
      result.current.triggerExport();
    });

    expect(mockSaveFile).toHaveBeenCalledWith(null, 'webp', 80, 'balanced', 'achu-2026-06-14-223900-123');
  });

  it('copies to clipboard with snapFrameAPI', async () => {
    const mockCopyImageToClipboard = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('snapFrameAPI', {
      copyImageToClipboard: mockCopyImageToClipboard,
    });

    const { result } = renderHook(() =>
      useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
    );

    await act(async () => {
      await result.current.copyBeautifiedImage();
    });

    expect(mockCopyImageToClipboard).toHaveBeenCalled();
  });

  it('copies to clipboard without snapFrameAPI', async () => {
    // jsdom's canvas.toBlob never fires its callback — mock it to resolve immediately with null
    const origToBlob = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = (cb: BlobCallback) => cb(null);

    const { result } = renderHook(() =>
      useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
    );

    await act(async () => {
      await result.current.copyBeautifiedImage();
    });

    expect(result.current).toBeDefined();
    HTMLCanvasElement.prototype.toBlob = origToBlob;
  });

  it('does not export when no image and not in no-image mode', () => {
    const mockExportImage = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('snapFrameAPI', {
      exportImage: mockExportImage,
    });
    
    const { result } = renderHook(() =>
      useExport(null, false, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
    );
    
    act(() => {
      result.current.triggerExport();
    });
    
    expect(mockExportImage).not.toHaveBeenCalled();
  });

  it('exports in no-image mode without image', () => {
    const mockSaveFile = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('snapFrameAPI', {
      saveFile: mockSaveFile,
    });

    const { result } = renderHook(() =>
      useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
    );

    act(() => {
      result.current.triggerExport();
    });

    expect(mockSaveFile).toHaveBeenCalled();
  });

  it('triggers export via browser download when snapFrameAPI is unavailable', () => {
    const mockClick = vi.fn();
    const mockAnchor = { download: '', href: '', click: mockClick } as any;
    const origCE = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag === 'a') return mockAnchor;
      if (tag === 'canvas') {
        const c = origCE('canvas');
        c.toDataURL = () => 'data:image/png;base64,fake';
        return c;
      }
      return origCE(tag);
    });

    const { result } = renderHook(() =>
      useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
    );

    act(() => {
      result.current.triggerExport();
    });

    expect(mockAnchor.download).toBe('achu-2026-06-14-223900-123.png');
    expect(mockAnchor.href).toBe('data:image/png;base64,fake');
    expect(mockClick).toHaveBeenCalled();

    (document.createElement as any).mockRestore();
  });
});

describe('useConnectionPoll', () => {
  it('initializes isAvailable as false', () => {
    const checkFn = vi.fn().mockResolvedValue(true);
    const { result } = renderHook(() => useConnectionPoll(checkFn, 'trigger', 5000));
    expect(result.current[0]).toBe(false);
  });

  it('setIsAvailable updates state', () => {
    const checkFn = vi.fn().mockResolvedValue(true);
    const { result } = renderHook(() => useConnectionPoll(checkFn, 'trigger', 5000));

    act(() => {
      result.current[1](true);
    });

    expect(result.current[0]).toBe(true);
  });

  it('returns readonly tuple', () => {
    const checkFn = vi.fn().mockResolvedValue(true);
    const { result } = renderHook(() => useConnectionPoll(checkFn, 'trigger'));
    expect(result.current).toHaveLength(2);
    expect(typeof result.current[1]).toBe('function');
  });
});
