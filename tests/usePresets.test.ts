import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useState } from 'react';
import { useHistory } from '../src/renderer/hooks/useHistory';

const mockTrackFeature = vi.hoisted(() => vi.fn());

vi.mock('../src/renderer/utils/telemetry', () => ({
  trackFeature: mockTrackFeature,
}));

import { usePresets } from '../src/renderer/hooks/usePresets';
import { Annotation, RenderConfig } from '../src/renderer/canvasRenderer';

describe('usePresets', () => {
  let mockSetImageSrc: ReturnType<typeof vi.fn<React.Dispatch<React.SetStateAction<string | null>>>>;
  let mockSetNoImageMode: ReturnType<typeof vi.fn<React.Dispatch<React.SetStateAction<boolean>>>>;
  let mockSetAnnotations: ReturnType<typeof vi.fn<React.Dispatch<React.SetStateAction<Annotation[]>>>>;
  let mockSetBackgroundType: ReturnType<typeof vi.fn<React.Dispatch<React.SetStateAction<'gradient' | 'color' | 'blur' | 'mesh' | 'shader'>>>>;
  let mockSetBackgroundValue: ReturnType<typeof vi.fn<React.Dispatch<React.SetStateAction<string>>>>;
  let mockGetCurrentConfig: ReturnType<typeof vi.fn<() => any>>;
  let mockPushHistory: ReturnType<typeof vi.fn<(config: any) => void>>;
  let mockSetRedactions: ReturnType<typeof vi.fn<React.Dispatch<React.SetStateAction<any[]>>>>;
  let mockSetBgGrain: ReturnType<typeof vi.fn<React.Dispatch<React.SetStateAction<number>>>>;
  let mockSetLightRaysStyle: ReturnType<typeof vi.fn<React.Dispatch<React.SetStateAction<'none' | 'diagonal' | 'spotlight' | 'aurora'>>>>;
  let mockSetLightRaysOpacity: ReturnType<typeof vi.fn<React.Dispatch<React.SetStateAction<number>>>>;
  let mockSetLightRaysAngle: ReturnType<typeof vi.fn<React.Dispatch<React.SetStateAction<number>>>>;
  let mockSetLightRaysCount: ReturnType<typeof vi.fn<React.Dispatch<React.SetStateAction<number>>>>;
  let mockSetLightRaysSourceX: ReturnType<typeof vi.fn<React.Dispatch<React.SetStateAction<number>>>>;
  let mockSetLightRaysSourceY: ReturnType<typeof vi.fn<React.Dispatch<React.SetStateAction<number>>>>;

  const defaultConfig: RenderConfig = {
    padding: 38,
    rounded: 20,
    shadow: 20,
    shadowColor: '#000000',
    shadowEnabled: true,
    inset: 0,
    insetColor: '#ffffff',
    border: 0,
    borderColor: '#ffffff',
    scale: 100,
    backgroundType: 'gradient',
    backgroundValue: 'linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%)',
    aspectRatio: 'Auto',
    canvasWidth: 800,
    canvasHeight: 600,
    paddingMode: 'fit',
    chromeStyle: 'none',
    watermarkEnabled: false,
    watermarkText: '',
    position: 'Middle center',
    annotations: [],
    bgGrain: 0,
    lightRaysStyle: 'none' as const,
    lightRaysOpacity: 30,
    lightRaysAngle: 135,
    lightRaysCount: 4,
    lightRaysSourceX: 50,
    lightRaysSourceY: 0,
  };

  beforeEach(() => {
    mockSetImageSrc = vi.fn<React.Dispatch<React.SetStateAction<string | null>>>();
    mockSetNoImageMode = vi.fn<React.Dispatch<React.SetStateAction<boolean>>>();
    mockSetAnnotations = vi.fn<React.Dispatch<React.SetStateAction<Annotation[]>>>();
    mockSetBackgroundType = vi.fn<React.Dispatch<React.SetStateAction<'gradient' | 'color' | 'blur' | 'mesh' | 'shader'>>>();
    mockSetBackgroundValue = vi.fn<React.Dispatch<React.SetStateAction<string>>>();
    mockGetCurrentConfig = vi.fn<() => any>().mockReturnValue(defaultConfig);
    mockPushHistory = vi.fn<(config: any) => void>();
    mockSetRedactions = vi.fn<React.Dispatch<React.SetStateAction<any[]>>>();
    mockSetBgGrain = vi.fn<React.Dispatch<React.SetStateAction<number>>>();
    mockSetLightRaysStyle = vi.fn<React.Dispatch<React.SetStateAction<'none' | 'diagonal' | 'spotlight' | 'aurora'>>>();
    mockSetLightRaysOpacity = vi.fn<React.Dispatch<React.SetStateAction<number>>>();
    mockSetLightRaysAngle = vi.fn<React.Dispatch<React.SetStateAction<number>>>();
    mockSetLightRaysCount = vi.fn<React.Dispatch<React.SetStateAction<number>>>();
    mockSetLightRaysSourceX = vi.fn<React.Dispatch<React.SetStateAction<number>>>();
    mockSetLightRaysSourceY = vi.fn<React.Dispatch<React.SetStateAction<number>>>();
    vi.restoreAllMocks();
    mockTrackFeature.mockClear();
  });

  const render = (overrides?: {
    backgroundType?: 'gradient' | 'color' | 'blur' | 'mesh' | 'shader';
    backgroundValue?: string;
    setRedactions?: React.Dispatch<React.SetStateAction<any[]>>;
    handlePasteImage?: (src: string) => void;
    notify?: (message: string, duration?: number) => void;
    onNewDocument?: () => string;
  }) =>
    renderHook(() =>
      usePresets(
        mockSetImageSrc,
        mockSetNoImageMode,
        mockSetAnnotations,
        overrides?.backgroundType ?? 'gradient',
        mockSetBackgroundType,
        overrides?.backgroundValue ?? 'linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%)',
        mockSetBackgroundValue,
        mockGetCurrentConfig,
        mockPushHistory,
        overrides?.setRedactions ?? mockSetRedactions,
        mockSetBgGrain,
        mockSetLightRaysStyle,
        mockSetLightRaysOpacity,
        mockSetLightRaysAngle,
        mockSetLightRaysCount,
        mockSetLightRaysSourceX,
        mockSetLightRaysSourceY,
        overrides?.handlePasteImage,
        overrides?.notify,
        overrides?.onNewDocument
      )
    );

  describe('initial state', () => {
    it('starts with empty custom presets', () => {
      const { result } = render();
      expect(result.current.customPresets).toEqual([]);
    });

    it('starts with empty preset name', () => {
      const { result } = render();
      expect(result.current.newPresetName).toBe('');
    });

    it('provides a fileInputRef', () => {
      const { result } = render();
      expect(result.current.fileInputRef).toBeDefined();
      expect(result.current.fileInputRef.current).toBeNull();
    });
  });

  describe('onImageLoaded', () => {
    it('sets the image src', () => {
      const { result } = render();
      act(() => {
        result.current.onImageLoaded('data:image/png;base64,abc123');
      });
      expect(mockSetImageSrc).toHaveBeenCalledWith('data:image/png;base64,abc123');
    });

    it('disables noImageMode', () => {
      const { result } = render();
      act(() => {
        result.current.onImageLoaded('test');
      });
      expect(mockSetNoImageMode).toHaveBeenCalledWith(false);
    });

    it('clears annotations', () => {
      const { result } = render();
      act(() => {
        result.current.onImageLoaded('test');
      });
      expect(mockSetAnnotations).toHaveBeenCalledWith([]);
    });

    it('clears redactions when setRedactions is provided', () => {
      const { result } = render();
      act(() => {
        result.current.onImageLoaded('test');
      });
      expect(mockSetRedactions).toHaveBeenCalledWith([]);
    });

    it('does not throw when setRedactions is undefined', () => {
      const { result } = render({ setRedactions: undefined });
      expect(() => {
        act(() => {
          result.current.onImageLoaded('test');
        });
      }).not.toThrow();
    });

    it('announces a new document when a source image loads', () => {
      const onNewDocument = vi.fn();
      const { result } = render({ onNewDocument });
      act(() => {
        result.current.onImageLoaded('test');
      });
      expect(onNewDocument).toHaveBeenCalledTimes(1);
    });

    it('records the minted document name on the import snapshot', () => {
      const onNewDocument = vi.fn(() => 'achu-2026-12-25-101010-111');
      const { result } = render({ onNewDocument });
      act(() => {
        result.current.onImageLoaded('test');
      });
      expect(mockPushHistory).toHaveBeenCalledWith(
        expect.objectContaining({ imageSrc: 'test', documentName: 'achu-2026-12-25-101010-111' })
      );
    });

    it('does not start a new document when pasting onto an existing canvas', async () => {
      const mockReadClipboard = vi.fn().mockResolvedValue('data:image/png;base64,sticker');
      vi.stubGlobal('snapFrameAPI', { readImageFromClipboard: mockReadClipboard });
      const onNewDocument = vi.fn();
      const handlePasteImage = vi.fn();

      const { result } = render({ handlePasteImage, onNewDocument });
      await act(async () => {
        await result.current.pasteFromClipboard();
      });

      expect(handlePasteImage).toHaveBeenCalledWith('data:image/png;base64,sticker');
      expect(onNewDocument).not.toHaveBeenCalled();
    });

    it('pushes history with cleared annotations and redactions', () => {
      const { result } = render();
      act(() => {
        result.current.onImageLoaded('test-image');
      });
      expect(mockPushHistory).toHaveBeenCalledWith({
        ...defaultConfig,
        imageSrc: 'test-image',
        annotations: [],
        redactions: [],
        noImage: false,
      });
    });

    it.each([null, 'previous-image'])('preserves the imported image when undoing the first edit from %s', (initialImage) => {
      const { result } = renderHook(() => {
        const [imageSrc, setImageSrc] = useState<string | null>(initialImage);
        const [padding, setPadding] = useState(38);
        const history = useHistory((config) => {
          setImageSrc(config.imageSrc ?? null);
          setPadding(config.padding);
        });
        const getCurrentConfig = (): RenderConfig => ({ ...defaultConfig, imageSrc, padding });
        const presets = usePresets(
          setImageSrc, mockSetNoImageMode, mockSetAnnotations,
          'gradient', mockSetBackgroundType, defaultConfig.backgroundValue,
          mockSetBackgroundValue, getCurrentConfig, history.pushHistory,
        );
        return {
          imageSrc, padding, ...history, onImageLoaded: presets.onImageLoaded,
          editPadding: (value: number) => {
            setPadding(value);
            history.pushHistory({ ...getCurrentConfig(), padding: value });
          },
        };
      });

      act(() => result.current.onImageLoaded('new-image'));
      act(() => result.current.editPadding(47));
      act(() => result.current.handleUndo());
      expect(result.current.imageSrc).toBe('new-image');
      expect(result.current.padding).toBe(38);
      act(() => result.current.handleRedo());
      expect(result.current.imageSrc).toBe('new-image');
      expect(result.current.padding).toBe(47);
    });
  });

  describe('saveCustomPreset', () => {
    it('does nothing when preset name is empty', () => {
      const { result } = render();
      act(() => {
        result.current.saveCustomPreset();
      });
      expect(result.current.customPresets).toEqual([]);
    });

    it('does nothing when preset name is only whitespace', () => {
      const { result } = render();
      act(() => {
        result.current.setNewPresetName('   ');
      });
      act(() => {
        result.current.saveCustomPreset();
      });
      expect(result.current.customPresets).toEqual([]);
    });

    it('creates a gradient preset', () => {
      const { result } = render({ backgroundType: 'gradient', backgroundValue: 'my-gradient' });
      act(() => {
        result.current.setNewPresetName('My Preset');
      });
      act(() => {
        result.current.saveCustomPreset();
      });
      expect(result.current.customPresets).toHaveLength(1);
      const preset = result.current.customPresets[0];
      expect(preset.name).toBe('My Preset');
      expect(preset.gradient).toBe('my-gradient');
      expect(preset.type).toBe('gradient');
      expect(preset.id).toMatch(/^custom-\d+$/);
    });

    it('creates a color preset', () => {
      const { result } = render({ backgroundType: 'color', backgroundValue: '#ff0000' });
      act(() => {
        result.current.setNewPresetName('Red');
      });
      act(() => {
        result.current.saveCustomPreset();
      });
      expect(result.current.customPresets).toHaveLength(1);
      const preset = result.current.customPresets[0];
      expect(preset.color).toBe('#ff0000');
      expect(preset.type).toBe('color');
    });

    it('clears preset name after saving', () => {
      const { result } = render();
      act(() => {
        result.current.setNewPresetName('Test Preset');
      });
      act(() => {
        result.current.saveCustomPreset();
      });
      expect(result.current.newPresetName).toBe('');
    });

    it('appends to existing presets', () => {
      const { result } = render();
      act(() => {
        result.current.setNewPresetName('First');
      });
      act(() => {
        result.current.saveCustomPreset();
      });
      act(() => {
        result.current.setNewPresetName('Second');
      });
      act(() => {
        result.current.saveCustomPreset();
      });
      expect(result.current.customPresets).toHaveLength(2);
    });
  });

  describe('deleteCustomPreset', () => {
    it('removes a preset by id and stops propagation', () => {
      const { result } = render();

      // Pre-populate customPresets directly for reliable setup
      act(() => {
        result.current.setCustomPresets([
          { id: 'preset-1', name: 'P1', type: 'gradient', gradient: 'g1' },
          { id: 'preset-2', name: 'P2', type: 'color', color: '#fff' },
        ]);
      });

      const mockEvent = { stopPropagation: vi.fn() } as unknown as React.MouseEvent;

      act(() => {
        result.current.deleteCustomPreset('preset-1', mockEvent);
      });

      expect(result.current.customPresets).toHaveLength(1);
      expect(result.current.customPresets[0].name).toBe('P2');
      expect(mockEvent.stopPropagation).toHaveBeenCalled();
    });

    it('does nothing when id does not exist', () => {
      const { result } = render();
      const mockEvent = { stopPropagation: vi.fn() } as unknown as React.MouseEvent;
      act(() => {
        result.current.deleteCustomPreset('non-existent', mockEvent);
      });
      expect(result.current.customPresets).toEqual([]);
      expect(mockEvent.stopPropagation).toHaveBeenCalled();
    });
  });

  describe('selectBackgroundPreset', () => {
    it('sets background type and value from a gradient preset', () => {
      const { result } = render();
      act(() => {
        result.current.selectBackgroundPreset({
          type: 'gradient',
          gradient: 'my-gradient-value',
        });
      });
      expect(mockSetBackgroundType).toHaveBeenCalledWith('gradient');
      expect(mockSetBackgroundValue).toHaveBeenCalledWith('my-gradient-value');
    });

    it('sets background type and value from a color preset', () => {
      const { result } = render();
      act(() => {
        result.current.selectBackgroundPreset({
          type: 'color',
          color: '#00ff00',
        });
      });
      expect(mockSetBackgroundType).toHaveBeenCalledWith('color');
      expect(mockSetBackgroundValue).toHaveBeenCalledWith('#00ff00');
      expect(mockTrackFeature).toHaveBeenCalledWith('preset_apply');
    });

    it('pushes history with the preset config', () => {
      const { result } = render();
      act(() => {
        result.current.selectBackgroundPreset({
          type: 'gradient',
          gradient: 'preset-gradient',
        });
      });
      expect(mockPushHistory).toHaveBeenCalledWith({
        ...defaultConfig,
        backgroundType: 'gradient',
        backgroundValue: 'preset-gradient',
      });
    });
  });

  describe('setNewPresetName', () => {
    it('updates the preset name state', () => {
      const { result } = render();
      act(() => {
        result.current.setNewPresetName('Hello');
      });
      expect(result.current.newPresetName).toBe('Hello');
    });
  });

  describe('setCustomPresets', () => {
    it('allows direct state override', () => {
      const { result } = render();
      act(() => {
        result.current.setCustomPresets([{ id: 'x', name: 'Direct' }]);
      });
      expect(result.current.customPresets).toHaveLength(1);
      expect(result.current.customPresets[0].name).toBe('Direct');
    });
  });

  describe('selectFile', () => {
    it('calls snapFrameAPI.openFile in Electron environment', async () => {
      const mockOpenFile = vi.fn().mockResolvedValue('data:image/png;base64,electron-test');
      vi.stubGlobal('snapFrameAPI', { openFile: mockOpenFile });

      const { result } = render();
      await act(async () => {
        await result.current.selectFile();
      });

      expect(mockOpenFile).toHaveBeenCalled();
      expect(mockSetImageSrc).toHaveBeenCalledWith('data:image/png;base64,electron-test');
      expect(mockSetNoImageMode).toHaveBeenCalledWith(false);
    });

    it('handles null return from snapFrameAPI.openFile', async () => {
      const mockOpenFile = vi.fn().mockResolvedValue(null);
      vi.stubGlobal('snapFrameAPI', { openFile: mockOpenFile });

      const { result } = render();
      await act(async () => {
        await result.current.selectFile();
      });

      expect(mockOpenFile).toHaveBeenCalled();
      expect(mockSetImageSrc).not.toHaveBeenCalled();
    });

    it('clicks hidden file input in browser environment', async () => {
      vi.stubGlobal('snapFrameAPI', undefined);
      const { result } = render();

      // Create a real input and assign it to the ref
      const input = document.createElement('input');
      const clickSpy = vi.spyOn(input, 'click');
      result.current.fileInputRef.current = input;

      await act(async () => {
        await result.current.selectFile();
      });

      expect(clickSpy).toHaveBeenCalled();
    });
  });

  describe('handleHTMLFileInput', () => {
    it('reads a file via FileReader', () => {
      const { result } = render();

      const file = new File(['test-image-data'], 'test.png', { type: 'image/png' });

      // Mock FileReader — readAsDataURL immediately triggers onload
      const mockFileReader = vi.fn(function (this: any) {
        this.onload = null;
        this.readAsDataURL = vi.fn(() => {
          if (this.onload) {
            this.onload({ target: { result: 'data:image/png;base64,fake' } });
          }
        });
      });
      vi.stubGlobal('FileReader', mockFileReader);

      const mockEvent = {
        target: { files: [file] },
      } as unknown as React.ChangeEvent<HTMLInputElement>;

      act(() => {
        result.current.handleHTMLFileInput(mockEvent);
      });

      expect(mockFileReader).toHaveBeenCalled();
      expect(mockSetImageSrc).toHaveBeenCalledWith('data:image/png;base64,fake');
    });

    it('does nothing when no files are selected', () => {
      const { result } = render();
      const mockEvent = {
        target: { files: [] },
      } as unknown as React.ChangeEvent<HTMLInputElement>;

      act(() => {
        result.current.handleHTMLFileInput(mockEvent);
      });

      expect(mockSetImageSrc).not.toHaveBeenCalled();
    });

    it('does nothing when files is null', () => {
      const { result } = render();
      const mockEvent = {
        target: { files: null },
      } as unknown as React.ChangeEvent<HTMLInputElement>;

      act(() => {
        result.current.handleHTMLFileInput(mockEvent);
      });

      expect(mockSetImageSrc).not.toHaveBeenCalled();
    });
  });

  describe('pasteFromClipboard', () => {
    it('reads image from clipboard via snapFrameAPI in Electron', async () => {
      const mockReadClipboard = vi.fn().mockResolvedValue('data:image/png;base64,clipboard-test');
      vi.stubGlobal('snapFrameAPI', { readImageFromClipboard: mockReadClipboard });

      const { result } = render();
      await act(async () => {
        await result.current.pasteFromClipboard();
      });

      expect(mockReadClipboard).toHaveBeenCalled();
      expect(mockSetImageSrc).toHaveBeenCalledWith('data:image/png;base64,clipboard-test');
    });

    it('notifies when clipboard has no image in Electron', async () => {
      const mockReadClipboard = vi.fn().mockResolvedValue(null);
      vi.stubGlobal('snapFrameAPI', { readImageFromClipboard: mockReadClipboard });
      const mockNotify = vi.fn();

      const { result } = render({ notify: mockNotify });
      await act(async () => {
        await result.current.pasteFromClipboard();
      });

      expect(mockNotify).toHaveBeenCalledWith('No image found in clipboard.', 4000);
    });

    it('calls handlePasteImage when provided', async () => {
      const mockReadClipboard = vi.fn().mockResolvedValue('data:image/png;base64,clipboard-test');
      vi.stubGlobal('snapFrameAPI', { readImageFromClipboard: mockReadClipboard });
      const mockHandlePasteImage = vi.fn();

      const { result } = render({ handlePasteImage: mockHandlePasteImage });
      await act(async () => {
        await result.current.pasteFromClipboard();
      });

      expect(mockReadClipboard).toHaveBeenCalled();
      expect(mockHandlePasteImage).toHaveBeenCalledWith('data:image/png;base64,clipboard-test');
      expect(mockSetImageSrc).not.toHaveBeenCalled();
    });
  });
});
