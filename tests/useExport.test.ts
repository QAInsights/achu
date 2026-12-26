import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const { mockRenderCanvas } = vi.hoisted(() => ({
  mockRenderCanvas: vi.fn(),
}));

const mockTrackFeature = vi.hoisted(() => vi.fn());

vi.mock('../src/renderer/canvasRenderer', () => ({
  renderCanvas: mockRenderCanvas,
}));

vi.mock('../src/renderer/utils/telemetry', () => ({
  trackFeature: mockTrackFeature,
}));

import { useExport } from '../src/renderer/hooks/useExport';
import { RenderConfig } from '../src/renderer/canvasRenderer';

// Simulates a canvas whose toDataURL returns a small base64 payload (~0.7KB actual)
function makeSmallBase64() {
  return 'data:image/png;base64,' + 'A'.repeat(1000);
}

// Simulates a canvas whose toDataURL returns ~9MB base64 payload
function makeLargeBase64() {
  return 'data:image/png;base64,' + 'A'.repeat(12000000);
}

describe('useExport', () => {
  let mockGetCurrentConfig: ReturnType<typeof vi.fn<() => RenderConfig>>;
  const mockEnsureDocumentName = vi.fn(() => 'achu-2026-06-14-223900-123');
  const mockSetDocumentName = vi.fn();

  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    mockRenderCanvas.mockReset();
    mockTrackFeature.mockClear();

    mockGetCurrentConfig = vi.fn<() => RenderConfig>().mockReturnValue({
      padding: 38,
      rounded: 20,
      scale: 100,
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%)',
      aspectRatio: 'Auto',
      canvasWidth: 800,
      canvasHeight: 600,
      selectedPreset: '',
      noImage: false,
    } as unknown as RenderConfig);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // Simple helper: mock renderCanvas to produce a given base64 payload
  function stubCanvas(size: 'small' | 'large') {
    const toData = size === 'large' ? makeLargeBase64() : makeSmallBase64();
    mockRenderCanvas.mockImplementation((canvas: HTMLCanvasElement) => {
      canvas.toDataURL = () => toData;
      canvas.toBlob = (cb: (b: Blob) => void) => {
        cb(new Blob([toData], { type: 'image/png' }));
      };
    });
  }

  function stubBeforeAfterImage() {
    class MockImage {
      naturalWidth = 100;
      naturalHeight = 100;
      width = 100;
      height = 100;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;

      set src(_value: string) {
        queueMicrotask(() => this.onload?.());
      }
    }

    vi.stubGlobal('Image', MockImage);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ({
      fillRect: vi.fn(),
      drawImage: vi.fn(),
      fillText: vi.fn(),
      beginPath: vi.fn(),
      rect: vi.fn(),
      roundRect: vi.fn(),
      fill: vi.fn(),
      clip: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
    } as any));
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(makeSmallBase64());
  }

  // -----------------------------------------------------------------------
  // initial state
  // -----------------------------------------------------------------------
  describe('initial state', () => {
    it('defaults export format to png', () => {
      const { result } = renderHook(() =>
        useExport('test-image', false, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );
      expect(result.current.exportFormat).toBe('png');
    });

    it('defaults jpeg quality to 90', () => {
      const { result } = renderHook(() =>
        useExport('test-image', false, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );
      expect(result.current.jpegQuality).toBe(90);
    });

    it('defaults compression mode to balanced', () => {
      const { result } = renderHook(() =>
        useExport('test-image', false, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );
      expect(result.current.compressionMode).toBe('balanced');
    });

    it('reads export format from localStorage if available', () => {
      localStorage.setItem('snapframe-user-defaults', JSON.stringify({ exportFormat: 'jpeg' }));
      const { result } = renderHook(() =>
        useExport('test-image', false, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );
      expect(result.current.exportFormat).toBe('jpeg');
    });

    it('reads webp export format from localStorage if available', () => {
      localStorage.setItem('snapframe-user-defaults', JSON.stringify({ exportFormat: 'webp' }));
      const { result } = renderHook(() =>
        useExport('test-image', false, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );
      expect(result.current.exportFormat).toBe('webp');
    });

    it('reads jpeg quality from localStorage if available', () => {
      localStorage.setItem('snapframe-user-defaults', JSON.stringify({ jpegQuality: 75 }));
      const { result } = renderHook(() =>
        useExport('test-image', false, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );
      expect(result.current.jpegQuality).toBe(75);
    });

    it('reads compression mode from localStorage if available', () => {
      localStorage.setItem('snapframe-user-defaults', JSON.stringify({ compressionMode: 'small' }));
      const { result } = renderHook(() =>
        useExport('test-image', false, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );
      expect(result.current.compressionMode).toBe('small');
    });

    it('handles malformed localStorage gracefully for export format', () => {
      localStorage.setItem('snapframe-user-defaults', 'bad-json');
      const { result } = renderHook(() =>
        useExport('test-image', false, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );
      expect(result.current.exportFormat).toBe('png');
    });

    it('handles malformed localStorage gracefully for jpeg quality', () => {
      localStorage.setItem('snapframe-user-defaults', 'bad-json');
      const { result } = renderHook(() =>
        useExport('test-image', false, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );
      expect(result.current.jpegQuality).toBe(90);
    });

    it('ignores invalid compression mode from localStorage', () => {
      localStorage.setItem('snapframe-user-defaults', JSON.stringify({ compressionMode: 'tiny' }));
      const { result } = renderHook(() =>
        useExport('test-image', false, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );
      expect(result.current.compressionMode).toBe('balanced');
    });

    it('ignores invalid export format from localStorage', () => {
      localStorage.setItem('snapframe-user-defaults', JSON.stringify({ exportFormat: 'gif' }));
      const { result } = renderHook(() =>
        useExport('test-image', false, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );
      expect(result.current.exportFormat).toBe('png');
    });
  });

  // -----------------------------------------------------------------------
  // setExportFormat
  // -----------------------------------------------------------------------
  describe('setExportFormat', () => {
    it('updates export format state', () => {
      const { result } = renderHook(() =>
        useExport('test-image', false, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );
      act(() => {
        result.current.setExportFormat('jpeg');
      });
      expect(result.current.exportFormat).toBe('jpeg');
    });

    it('can switch to webp', () => {
      const { result } = renderHook(() =>
        useExport('test-image', false, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );
      act(() => {
        result.current.setExportFormat('webp');
      });
      expect(result.current.exportFormat).toBe('webp');
    });
  });

  // -----------------------------------------------------------------------
  // setJpegQuality
  // -----------------------------------------------------------------------
  describe('setJpegQuality', () => {
    it('updates jpeg quality state', () => {
      const { result } = renderHook(() =>
        useExport('test-image', false, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );
      act(() => {
        result.current.setJpegQuality(50);
      });
      expect(result.current.jpegQuality).toBe(50);
    });
  });

  // -----------------------------------------------------------------------
  // checkOgSizeLimit (exercised via triggerExport)
  // -----------------------------------------------------------------------
  describe('checkOgSizeLimit', () => {
    it('does NOT call confirm for OG preset with small file', async () => {
      stubCanvas('small');
      const mockConfirm = vi.fn();
      vi.stubGlobal('confirm', mockConfirm);
      vi.stubGlobal('snapFrameAPI', { saveFile: vi.fn().mockResolvedValue(true) });
      mockGetCurrentConfig.mockReturnValue({
        ...mockGetCurrentConfig(),
        selectedPreset: 'OG Image',
      });

      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      await expect(result.current.triggerExport()).resolves.toBe('saved');

      expect(mockConfirm).not.toHaveBeenCalled();
    });

    it('calls confirm for OG preset with large file', async () => {
      stubCanvas('large');
      const mockConfirm = vi.fn().mockReturnValue(false);
      vi.stubGlobal('confirm', mockConfirm);

      mockGetCurrentConfig.mockReturnValue({
        ...mockGetCurrentConfig(),
        selectedPreset: 'OG Image',
      });

      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      await expect(result.current.triggerExport()).resolves.toBe('cancelled');

      expect(mockConfirm).toHaveBeenCalledWith(
        'The image is 8.58MB, which exceeds the 8MB limit many social/Open Graph previews accept (iMessage, WhatsApp, Facebook, LinkedIn). Export as JPEG or reduce padding/scale to shrink it.\n\nExport anyway?'
      );
    });

    it('does NOT call confirm for non-OG preset with large file', async () => {
      stubCanvas('large');
      const mockConfirm = vi.fn();
      vi.stubGlobal('confirm', mockConfirm);
      // Provide snapFrameAPI so link.click() is avoided in jsdom
      vi.stubGlobal('snapFrameAPI', { saveFile: vi.fn().mockResolvedValue(true) });

      mockGetCurrentConfig.mockReturnValue({
        ...mockGetCurrentConfig(),
        selectedPreset: 'MacBook Pro',
      });

      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      await result.current.triggerExport();

      expect(mockConfirm).not.toHaveBeenCalled();
    });

    it("treats 'LinkedIn Post' as OG preset", async () => {
      stubCanvas('large');
      const mockConfirm = vi.fn();
      vi.stubGlobal('confirm', mockConfirm);

      mockGetCurrentConfig.mockReturnValue({
        ...mockGetCurrentConfig(),
        selectedPreset: 'LinkedIn Post',
      });

      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      await result.current.triggerExport();

      expect(mockConfirm).toHaveBeenCalled();
    });

    it("treats 'Facebook Cover' as OG preset", async () => {
      stubCanvas('large');
      const mockConfirm = vi.fn();
      vi.stubGlobal('confirm', mockConfirm);

      mockGetCurrentConfig.mockReturnValue({
        ...mockGetCurrentConfig(),
        selectedPreset: 'Facebook Cover',
      });

      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      await result.current.triggerExport();

      expect(mockConfirm).toHaveBeenCalled();
    });

    it("treats 'Ad Banner' as OG preset", async () => {
      stubCanvas('large');
      const mockConfirm = vi.fn();
      vi.stubGlobal('confirm', mockConfirm);

      mockGetCurrentConfig.mockReturnValue({
        ...mockGetCurrentConfig(),
        selectedPreset: 'Ad Banner',
      });

      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      await result.current.triggerExport();

      expect(mockConfirm).toHaveBeenCalled();
    });
  });

  // -----------------------------------------------------------------------
  // triggerExport
  // -----------------------------------------------------------------------
  describe('triggerExport', () => {
    it('resolves cancelled when no image and not in noImageMode', async () => {
      const { result } = renderHook(() =>
        useExport(null, false, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );
      await expect(result.current.triggerExport()).resolves.toBe('cancelled');
    });

    it('works in noImageMode without image', async () => {
      stubCanvas('small');
      vi.stubGlobal('snapFrameAPI', { saveFile: vi.fn().mockResolvedValue(true) });
      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );
      await expect(result.current.triggerExport()).resolves.toBe('saved');
    });

    it('records a successful PNG export after saveFile resolves true', async () => {
      stubCanvas('small');
      const saveFile = vi.fn().mockResolvedValue(true);
      const onExportSuccess = vi.fn();
      vi.stubGlobal('snapFrameAPI', { saveFile });
      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName, onExportSuccess)
      );

      await expect(result.current.triggerExport()).resolves.toBe('saved');

      expect(saveFile).toHaveBeenCalledTimes(1);
      expect(onExportSuccess).toHaveBeenCalledTimes(1);
      expect(mockTrackFeature).toHaveBeenCalledWith('export_png');
    });

    it('does not record a cancelled PNG export', async () => {
      stubCanvas('small');
      const saveFile = vi.fn().mockResolvedValue(false);
      const onExportSuccess = vi.fn();
      vi.stubGlobal('snapFrameAPI', { saveFile });
      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName, onExportSuccess)
      );

      await expect(result.current.triggerExport()).resolves.toBe('cancelled');

      expect(saveFile).toHaveBeenCalledTimes(1);
      expect(onExportSuccess).not.toHaveBeenCalled();
      expect(mockTrackFeature).not.toHaveBeenCalledWith('export_png');
      expect(mockTrackFeature).not.toHaveBeenCalledWith('err_export');
    });

    it('records an export error when saveFile rejects', async () => {
      stubCanvas('small');
      const saveFile = vi.fn().mockRejectedValue(new Error('Write failed'));
      const onExportSuccess = vi.fn();
      vi.stubGlobal('snapFrameAPI', { saveFile });
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName, onExportSuccess)
      );

      await expect(result.current.triggerExport()).rejects.toThrow('Write failed');

      expect(saveFile).toHaveBeenCalledTimes(1);
      expect(onExportSuccess).not.toHaveBeenCalled();
      expect(mockTrackFeature).toHaveBeenCalledWith('err_export');
      expect(errorSpy).toHaveBeenCalledWith('Export failed:', expect.any(Error));
    });

    it('rejects render failures and records err_export without success', async () => {
      const renderError = new Error('Render failed');
      mockRenderCanvas.mockImplementation(() => {
        throw renderError;
      });
      const onExportSuccess = vi.fn();
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName, onExportSuccess)
      );

      await expect(result.current.triggerExport()).rejects.toBe(renderError);

      expect(onExportSuccess).not.toHaveBeenCalled();
      expect(mockTrackFeature).toHaveBeenCalledWith('err_export');
      expect(mockTrackFeature).not.toHaveBeenCalledWith('export_png');
      expect(errorSpy).toHaveBeenCalledWith('Export failed:', renderError);
    });

    it('uses browser download fallback when snapFrameAPI is unavailable', async () => {
      stubCanvas('small');
      vi.stubGlobal('snapFrameAPI', undefined);

      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      const mockLink = document.createElement('a');
      const clickSpy = vi.spyOn(mockLink, 'click');
      const origCreateElement = document.createElement.bind(document);
      vi.spyOn(document, 'createElement').mockImplementation(((tag: string, opts?: ElementCreationOptions) => {
        if (tag === 'a') return mockLink;
        return origCreateElement(tag, opts);
      }) as typeof document.createElement);

      await expect(result.current.triggerExport()).resolves.toBe('saved');

      expect(clickSpy).toHaveBeenCalled();
      expect(mockLink.download).toBe('achu-2026-06-14-223900-123.png');
    });

    it('uses JPEG mime type when exportFormat is jpeg', async () => {
      stubCanvas('small');
      vi.stubGlobal('snapFrameAPI', undefined);

      const mockLink = document.createElement('a');
      vi.spyOn(mockLink, 'click');
      const origCreateElement = document.createElement.bind(document);

      // Capture the canvas created by useExport so we can spy on toDataURL
      vi.spyOn(document, 'createElement').mockImplementation(((tag: string, opts?: ElementCreationOptions) => {
        if (tag === 'canvas') {
          const c = origCreateElement(tag, opts) as HTMLCanvasElement;
          c.toDataURL = () => makeSmallBase64();
          return c;
        }
        if (tag === 'a') return mockLink;
        return origCreateElement(tag, opts);
      }) as typeof document.createElement);

      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      act(() => {
        result.current.setExportFormat('jpeg');
      });

      // Override renderCanvas to not interfere with the canvas's toDataURL
      mockRenderCanvas.mockImplementation(() => {});

      await result.current.triggerExport();

      // Verify the canvas was used — the link was clicked with correct extension
      expect(mockLink.download).toContain('.jpg');
    });

    it('uses .jpg extension for JPEG export via browser download', async () => {
      stubCanvas('small');
      vi.stubGlobal('snapFrameAPI', undefined);

      const mockLink = document.createElement('a');
      vi.spyOn(mockLink, 'click');
      const origCreateElement = document.createElement.bind(document);
      vi.spyOn(document, 'createElement').mockImplementation(((tag: string, opts?: ElementCreationOptions) => {
        if (tag === 'a') return mockLink;
        return origCreateElement(tag, opts);
      }) as typeof document.createElement);

      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      act(() => {
        result.current.setExportFormat('jpeg');
      });

      await result.current.triggerExport();

      expect(mockLink.download).toContain('.jpg');
    });

    it('calls snapFrameAPI.saveFile with correct args for JPEG path', async () => {
      stubCanvas('small');
      const saveFileSpy = vi.fn().mockResolvedValue(true);
      vi.stubGlobal('snapFrameAPI', { saveFile: saveFileSpy });

      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      act(() => {
        result.current.setExportFormat('jpeg');
      });

      await result.current.triggerExport();

      expect(saveFileSpy).toHaveBeenCalled();
      const call = saveFileSpy.mock.calls[0];
      expect(call[1]).toBe('jpeg');
    });

    it('suggests the document name so consecutive exports never collide', async () => {
      stubCanvas('small');
      const saveFileSpy = vi.fn().mockResolvedValue(true);
      vi.stubGlobal('snapFrameAPI', { saveFile: saveFileSpy });

      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      await result.current.triggerExport();

      expect(saveFileSpy).toHaveBeenCalledWith(
        expect.any(String),
        'png',
        90,
        'balanced',
        'achu-2026-06-14-223900-123'
      );
    });

    it('calls snapFrameAPI.saveFile with correct args for WebP path', async () => {
      stubCanvas('small');
      const saveFileSpy = vi.fn().mockResolvedValue(true);
      vi.stubGlobal('snapFrameAPI', { saveFile: saveFileSpy });

      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      act(() => {
        result.current.setExportFormat('webp');
      });

      await result.current.triggerExport();

      expect(saveFileSpy).toHaveBeenCalled();
      const call = saveFileSpy.mock.calls[0];
      expect(call[1]).toBe('webp');
    });

    it('passes selected compression mode to snapFrameAPI.saveFile', async () => {
      stubCanvas('small');
      const saveFileSpy = vi.fn().mockResolvedValue(true);
      vi.stubGlobal('snapFrameAPI', { saveFile: saveFileSpy });

      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      act(() => {
        result.current.setCompressionMode('small');
      });

      await result.current.triggerExport();

      expect(saveFileSpy).toHaveBeenCalledWith(expect.any(String), 'png', 90, 'small', 'achu-2026-06-14-223900-123');
    });

    it('shows the OG tip after the export success toast for files > 300KB', async () => {
      stubCanvas('small');
      const mockNotify = vi.fn();
      const saveFileSpy = vi.fn().mockResolvedValue(true);
      vi.stubGlobal('snapFrameAPI', { saveFile: saveFileSpy });

      mockGetCurrentConfig.mockReturnValue({
        ...mockGetCurrentConfig(),
        selectedPreset: 'OG Image',
      });

      // Canvas producing ~375KB base64 (>300KB, <8MB)
      const medBase64 = 'data:image/png;base64,' + 'A'.repeat(500000);
      mockRenderCanvas.mockImplementation((canvas: HTMLCanvasElement) => {
        canvas.toDataURL = () => medBase64;
      });

      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName, undefined, mockNotify)
      );

      const exportResult = await result.current.triggerExport();
      mockNotify('Exported successfully');
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(exportResult).toBe('saved');
      expect(mockNotify).toHaveBeenNthCalledWith(1, 'Exported successfully');
      expect(mockNotify).toHaveBeenLastCalledWith(
        'Exported. Tip: Keep Open Graph images under 300KB for best link preview performance.',
        6000
      );
    });

    it('does not notify with the tip for non-OG preset', async () => {
      stubCanvas('small');
      const mockNotify = vi.fn();
      const saveFileSpy = vi.fn().mockResolvedValue(true);
      vi.stubGlobal('snapFrameAPI', { saveFile: saveFileSpy });

      mockGetCurrentConfig.mockReturnValue({
        ...mockGetCurrentConfig(),
        selectedPreset: 'MacBook Pro',
      });

      const medBase64 = 'data:image/png;base64,' + 'A'.repeat(500000);
      mockRenderCanvas.mockImplementation((canvas: HTMLCanvasElement) => {
        canvas.toDataURL = () => medBase64;
      });

      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName, undefined, mockNotify)
      );

      await result.current.triggerExport();

      expect(mockNotify).not.toHaveBeenCalled();
    });

    it('uses .webp extension for browser download when format is webp', async () => {
      vi.stubGlobal('snapFrameAPI', undefined);

      const mockLink = { download: '', href: '', click: vi.fn() };
      const origCE = document.createElement.bind(document);
      vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
        if (tag === 'a') return mockLink as any;
        if (tag === 'canvas') {
          const c = origCE('canvas');
          c.toDataURL = () => 'data:image/webp;base64,fake';
          return c;
        }
        return origCE(tag as keyof HTMLElementTagNameMap);
      }) as typeof document.createElement);

      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      act(() => {
        result.current.setExportFormat('webp');
      });

      await result.current.triggerExport();

      expect(mockLink.download).toBe('achu-2026-06-14-223900-123.webp');
      expect(mockLink.href).toBe('data:image/webp;base64,fake');
      expect(mockLink.click).toHaveBeenCalled();

      (document.createElement as any).mockRestore();
    });
  });

  // -----------------------------------------------------------------------
  // copyBeautifiedImage
  // -----------------------------------------------------------------------
  describe('copyBeautifiedImage', () => {
    it('is a no-op when no image and not in noImageMode', async () => {
      const { result } = renderHook(() =>
        useExport(null, false, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );
      await act(async () => {
        await result.current.copyBeautifiedImage();
      });
      // Should not throw
    });

    it('uses navigator.clipboard.write when snapFrameAPI is absent', async () => {
      stubCanvas('small');
      vi.stubGlobal('snapFrameAPI', undefined);

      const writeSpy = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', {
        value: { write: writeSpy },
        writable: true,
        configurable: true,
      });

      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      await act(async () => {
        await result.current.copyBeautifiedImage();
      });

      expect(writeSpy).toHaveBeenCalled();
      expect(mockTrackFeature).toHaveBeenCalledWith('export_copy');
    });

    it('rejects a failed bridge copy without recording success', async () => {
      stubCanvas('small');
      const copyImageToClipboard = vi.fn().mockResolvedValue(false);
      const onExportSuccess = vi.fn();
      vi.stubGlobal('snapFrameAPI', { copyImageToClipboard });

      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName, onExportSuccess)
      );

      await act(async () => {
        await expect(result.current.copyBeautifiedImage()).rejects.toThrow('Copy failed');
      });

      expect(copyImageToClipboard).toHaveBeenCalled();
      expect(onExportSuccess).not.toHaveBeenCalled();
      expect(mockTrackFeature).not.toHaveBeenCalledWith('export_copy');
    });

    it('aborts clipboard write when OG size limit check returns false', async () => {
      stubCanvas('large');
      const mockConfirm = vi.fn().mockReturnValue(false);
      vi.stubGlobal('confirm', mockConfirm);
      const writeSpy = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', {
        value: { write: writeSpy },
        writable: true,
        configurable: true,
      });

      mockGetCurrentConfig.mockReturnValue({
        ...mockGetCurrentConfig(),
        selectedPreset: 'OG Image',
      });

      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      await act(async () => {
        await result.current.copyBeautifiedImage();
      });

      expect(mockConfirm).toHaveBeenCalled();
      expect(writeSpy).not.toHaveBeenCalled();
    });
  });

  describe('exportBeforeAfter', () => {
    it('resolves cancelled when there is no image', async () => {
      const { result } = renderHook(() =>
        useExport(null, false, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      await expect(result.current.exportBeforeAfter()).resolves.toBe('cancelled');
    });

    it('resolves cancelled when saveFile returns false', async () => {
      stubBeforeAfterImage();
      const saveFile = vi.fn().mockResolvedValue(false);
      vi.stubGlobal('snapFrameAPI', { saveFile });
      const { result } = renderHook(() =>
        useExport('data:image/png;base64,image', false, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      await expect(result.current.exportBeforeAfter()).resolves.toBe('cancelled');
      expect(saveFile).toHaveBeenCalled();
      expect(mockTrackFeature).not.toHaveBeenCalledWith('export_before_after');
    });

    it('resolves saved when saveFile succeeds', async () => {
      stubBeforeAfterImage();
      const saveFile = vi.fn().mockResolvedValue(true);
      vi.stubGlobal('snapFrameAPI', { saveFile });
      const { result } = renderHook(() =>
        useExport('data:image/png;base64,image', false, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      await expect(result.current.exportBeforeAfter()).resolves.toBe('saved');
      expect(mockTrackFeature).toHaveBeenCalledWith('export_before_after');
    });

    it('rejects when saveFile fails', async () => {
      stubBeforeAfterImage();
      vi.stubGlobal('snapFrameAPI', { saveFile: vi.fn().mockRejectedValue(new Error('Write failed')) });
      const { result } = renderHook(() =>
        useExport('data:image/png;base64,image', false, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      await expect(result.current.exportBeforeAfter()).rejects.toThrow('Write failed');
    });
  });

  describe('copyBeforeAfter', () => {
    it('rejects when the bridge reports that copying failed', async () => {
      stubBeforeAfterImage();
      const copyImageToClipboard = vi.fn().mockResolvedValue(false);
      vi.stubGlobal('snapFrameAPI', { copyImageToClipboard });
      const { result } = renderHook(() =>
        useExport('data:image/png;base64,image', false, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      await expect(result.current.copyBeforeAfter()).rejects.toThrow('Copy failed');
      expect(copyImageToClipboard).toHaveBeenCalled();
    });
  });

  // -----------------------------------------------------------------------
  // saveToGallery
  // -----------------------------------------------------------------------
  describe('saveToGallery', () => {
    it('returns success false in Screenshot mode if imageSrc is null', async () => {
      const { result } = renderHook(() =>
        useExport(null, false, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      const res = await act(async () => {
        return await result.current.saveToGallery();
      });

      expect(res.success).toBe(false);
      expect(mockTrackFeature).not.toHaveBeenCalled();
    });

    it('returns RENDER_FAILED when the canvas produces no usable image data', async () => {
      mockRenderCanvas.mockImplementation((canvas: HTMLCanvasElement) => {
        canvas.toDataURL = () => '';
      });

      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      const res = await act(async () => {
        return await result.current.saveToGallery();
      });

      expect(res).toEqual({
        success: false,
        error: {
          code: 'RENDER_FAILED',
          message: 'Canvas produced no image data (the canvas may exceed GPU limits or the renderer ran out of memory).',
        },
      });
      expect(mockTrackFeature).toHaveBeenCalledWith('err_gallery_save');
    });

    it('saves successfully in Code Studio mode when imageSrc is null', async () => {
      stubCanvas('small');
      const saveToGallerySpy = vi.fn().mockResolvedValue({
        success: true,
        data: { path: '/path/to/gallery/test.png', name: 'test.png', documentName: 'test' }
      });
      vi.stubGlobal('snapFrameAPI', { saveToGallery: saveToGallerySpy });

      mockGetCurrentConfig.mockReturnValue({
        ...mockGetCurrentConfig(),
        codeStudioActive: true,
        noImage: true,
      });

      const { result } = renderHook(() =>
        useExport(null, true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      const res = await act(async () => {
        return await result.current.saveToGallery();
      });

      expect(saveToGallerySpy).toHaveBeenCalled();
      expect(res.success).toBe(true);
      expect(res.name).toBe('test.png');
      expect(mockTrackFeature).toHaveBeenCalledWith('gallery_save');
    });

    it('saves successfully in Code Studio mode when imageSrc is not null (preserved)', async () => {
      stubCanvas('small');
      const saveToGallerySpy = vi.fn().mockResolvedValue({
        success: true,
        data: { path: '/path/to/gallery/test.png', name: 'test.png', documentName: 'test' }
      });
      vi.stubGlobal('snapFrameAPI', { saveToGallery: saveToGallerySpy });

      mockGetCurrentConfig.mockReturnValue({
        ...mockGetCurrentConfig(),
        codeStudioActive: true,
        noImage: true,
      });

      const { result } = renderHook(() =>
        useExport('data:image/png;base64,mockImage', true, mockGetCurrentConfig, mockEnsureDocumentName, mockSetDocumentName)
      );

      const res = await act(async () => {
        return await result.current.saveToGallery();
      });

      expect(saveToGallerySpy).toHaveBeenCalled();
      expect(res.success).toBe(true);
      expect(res.name).toBe('test.png');
    });
  });
});
