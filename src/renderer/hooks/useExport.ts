import { useState } from 'react';
import { renderCanvas, RenderConfig, preloadBgImage } from '../canvasRenderer';
import { onNoiseReady } from '../shaders/shaderWebGL';
import { composeBeforeAfter, renderRawBeforePanel } from '../utils/beforeAfterExport';
import { trackFeature } from '../utils/telemetry';

export type CompressionMode = 'original' | 'balanced' | 'small';

const exportFeatureByFormat = {
  png: 'export_png',
  jpeg: 'export_jpeg',
  webp: 'export_webp',
} as const;

export function useExport(
  imageSrc: string | null,
  noImageMode: boolean,
  getCurrentConfig: () => RenderConfig,
  ensureDocumentName: () => string,
  setDocumentName: (name: string) => void,
  /** Fired after a successful copy / file export / gallery save (privacy-first growth counter). */
  onExportSuccess?: () => void,
  notify?: (message: string, duration?: number) => void
) {
  const [exportFormat, setExportFormat] = useState<'png' | 'jpeg' | 'webp'>(() => {
    try {
      const saved = localStorage.getItem('snapframe-user-defaults');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.exportFormat === 'png' || parsed.exportFormat === 'jpeg' || parsed.exportFormat === 'webp') return parsed.exportFormat;
      }
    } catch (e) {}
    return 'png';
  });
  const [jpegQuality, setJpegQuality] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('snapframe-user-defaults');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.jpegQuality !== undefined) return parsed.jpegQuality;
      }
    } catch (e) {}
    return 90;
  });
  const [compressionMode, setCompressionMode] = useState<CompressionMode>(() => {
    try {
      const saved = localStorage.getItem('snapframe-user-defaults');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.compressionMode === 'original' || parsed.compressionMode === 'balanced' || parsed.compressionMode === 'small') {
          return parsed.compressionMode;
        }
      }
    } catch (e) {}
    return 'balanced';
  });

  const checkOgSizeLimit = (base64Data: string): boolean => {
    const config = getCurrentConfig();
    const selectedPreset = config.selectedPreset || '';
    const isOgPreset = selectedPreset && (
      selectedPreset.includes('OG') || 
      selectedPreset.includes('Link') || 
      selectedPreset.includes('Ad') || 
      selectedPreset.includes('Facebook') || 
      selectedPreset.includes('LinkedIn')
    );
    if (!isOgPreset) return true;

    const sizeInBytes = base64Data.length * 0.75;
    const sizeInMb = sizeInBytes / (1024 * 1024);
    if (sizeInMb > 8) {
      return confirm(
        `The image is ${sizeInMb.toFixed(2)}MB, which exceeds the 8MB limit many social/Open Graph previews accept (iMessage, WhatsApp, Facebook, LinkedIn). Export as JPEG or reduce padding/scale to shrink it.\n\nExport anyway?`
      );
    }
    return true;
  };

  const loadImages = (
    screenshotSrc: string | null,
    backgroundVal: string,
    callback: (screenshotImg: HTMLImageElement | null) => void
  ) => {
    const bgType = getCurrentConfig().backgroundType;
    let pending = 0;
    let screenshotImg: HTMLImageElement | null = null;
    let called = false;

    const checkDone = () => {
      if (pending === 0 && !called) {
        called = true;
        callback(screenshotImg);
      }
    };

    if (!noImageMode && screenshotSrc) {
      pending++;
      screenshotImg = new Image();
      screenshotImg.src = screenshotSrc;
      screenshotImg.onload = () => {
        pending--;
        checkDone();
      };
      screenshotImg.onerror = () => {
        pending--;
        checkDone();
      };
    }

    // Preload all url() images into bgImageCache so renderCanvas finds them loaded
    if (bgType === 'gradient') {
      const urlPattern = /url\(['"]?([^'"()]+)['"]?\)/g;
      let urlMatch;
      while ((urlMatch = urlPattern.exec(backgroundVal)) !== null) {
        const imgUrl = urlMatch[1];
        pending++;
        preloadBgImage(imgUrl, () => {
          pending--;
          checkDone();
        });
      }
    }

    // grainGradient and pulsingBorder WebGL shaders need the noise texture loaded
    const config = getCurrentConfig();
    if (bgType === 'shader' && (config.shaderType === 'grainGradient' || config.shaderType === 'pulsingBorder')) {
      pending++;
      onNoiseReady(() => {
        pending--;
        checkDone();
      });
    }

    checkDone();
  };

  const copyBeautifiedImage = async (caption?: string): Promise<void> => {
    if (!noImageMode && !imageSrc) return;
    return new Promise<void>((resolve, reject) => {
      loadImages(imageSrc, getCurrentConfig().backgroundValue, async (img) => {
        try {
          const canvas = document.createElement('canvas');
          renderCanvas(canvas, img, getCurrentConfig());
          const base64Data = canvas.toDataURL('image/png');
          
          if (!checkOgSizeLimit(base64Data)) {
            resolve();
            return;
          }

          const config = getCurrentConfig();
          const codeText = (config.codeStudioActive && config.codeStudioCode) ? config.codeStudioCode : undefined;
          // Prefer explicit share caption (viral), then Code Studio source, else nothing.
          const clipboardText = caption ?? codeText;

          if (window.snapFrameAPI) {
            const copied = await window.snapFrameAPI.copyImageToClipboard(base64Data, clipboardText);
            if (copied === false) {
              reject(new Error('Copy failed'));
              return;
            }
          } else {
            const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
            if (blob) {
              const clipboardItems: Record<string, Blob> = { 'image/png': blob };
              if (clipboardText) {
                clipboardItems['text/plain'] = new Blob([clipboardText], { type: 'text/plain' });
              }
              await navigator.clipboard.write([new ClipboardItem(clipboardItems)]);
            }
          }
          onExportSuccess?.();
          trackFeature('export_copy');
          resolve();
        } catch (err) {
          reject(err);
        }
      });
    });
  };

  const buildBeforeAfterCanvas = (
    img: HTMLImageElement | null,
    resolveEmpty: () => void
  ): HTMLCanvasElement | null => {
    if (!img || noImageMode) {
      resolveEmpty();
      return null;
    }
    const afterCanvas = document.createElement('canvas');
    renderCanvas(afterCanvas, img, getCurrentConfig());
    const targetH = Math.min(afterCanvas.height, 900);
    const beforeCanvas = renderRawBeforePanel(img, targetH);
    return composeBeforeAfter(beforeCanvas, afterCanvas);
  };

  const exportBeforeAfter = (): Promise<'saved' | 'cancelled'> => {
    if (!imageSrc || noImageMode) return Promise.resolve('cancelled');
    return new Promise<'saved' | 'cancelled'>((resolve, reject) => {
      loadImages(imageSrc, getCurrentConfig().backgroundValue, async (img) => {
        try {
          const composed = buildBeforeAfterCanvas(img, () => resolve('cancelled'));
          if (!composed) return;
          const base64Data = composed.toDataURL('image/png');
          const docName = ensureDocumentName();
          if (window.snapFrameAPI) {
            const saved = await window.snapFrameAPI.saveFile(base64Data, 'png', 100, 'original', `${docName}-before-after`);
            if (!saved) {
              resolve('cancelled');
              return;
            }
          } else {
            const link = document.createElement('a');
            link.download = `${docName}-before-after.png`;
            link.href = base64Data;
            link.click();
          }
          trackFeature('export_before_after');
          resolve('saved');
        } catch (err) {
          reject(err);
        }
      });
    });
  };

  const copyBeforeAfter = async (): Promise<void> => {
    if (!imageSrc || noImageMode) return;
    return new Promise<void>((resolve, reject) => {
      loadImages(imageSrc, getCurrentConfig().backgroundValue, async (img) => {
        try {
          const composed = buildBeforeAfterCanvas(img, () => resolve());
          if (!composed) return;
          const base64Data = composed.toDataURL('image/png');
          if (window.snapFrameAPI) {
            const copied = await window.snapFrameAPI.copyImageToClipboard(base64Data);
            if (copied === false) throw new Error('Copy failed');
            if (copied) trackFeature('export_before_after');
          } else {
            const blob = await new Promise<Blob | null>((res) => composed.toBlob(res, 'image/png'));
            if (blob) {
              await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
              trackFeature('export_before_after');
            }
          }
          resolve();
        } catch (err) {
          reject(err);
        }
      });
    });
  };

  const saveToGallery = (): Promise<{ success: boolean; path?: string; name?: string; error?: { code: string; message: string } }> => {
    if (!noImageMode && !imageSrc) {
      return Promise.resolve({
        success: false,
        error: { code: 'NO_IMAGE', message: 'Nothing to save yet.' },
      });
    }
    return new Promise((resolve) => {
      loadImages(imageSrc, getCurrentConfig().backgroundValue, async (img) => {
        try {
          const canvas = document.createElement('canvas');
          renderCanvas(canvas, img, getCurrentConfig());
          const mime = exportFormat === 'jpeg' ? 'image/jpeg' : exportFormat === 'webp' ? 'image/webp' : 'image/png';
          const base64Data = canvas.toDataURL(mime, jpegQuality / 100);
          const payload = base64Data?.split(',')[1] || '';

          if (!base64Data || !base64Data.startsWith('data:image/') || payload.length === 0) {
            trackFeature('err_gallery_save');
            resolve({
              success: false,
              error: {
                code: 'RENDER_FAILED',
                message: 'Canvas produced no image data (the canvas may exceed GPU limits or the renderer ran out of memory).',
              },
            });
            return;
          }

          if (window.snapFrameAPI) {
            const docName = ensureDocumentName();
            const projectConfig = getCurrentConfig();
            const result = await window.snapFrameAPI.saveToGallery(
              base64Data,
              exportFormat,
              jpegQuality,
              compressionMode,
              docName,
              projectConfig,
              imageSrc
            );
            if (result.success && result.data) {
              if (result.data.documentName) {
                setDocumentName(result.data.documentName);
              }
              onExportSuccess?.();
              trackFeature('gallery_save');
              resolve({ success: true, path: result.data.path, name: result.data.name });
            } else {
              trackFeature('err_gallery_save');
              resolve({ success: false, error: result.error });
            }
          } else {
            resolve({
              success: false,
              error: { code: 'NO_BRIDGE', message: 'Desktop bridge unavailable.' },
            });
          }
        } catch (err) {
          console.error('Failed to save to gallery:', err);
          trackFeature('err_gallery_save');
          resolve({
            success: false,
            error: {
              code: 'RENDER_FAILED',
              message: err instanceof Error ? err.message : String(err),
            },
          });
        }
      });
    });
  };

  const triggerExport = (): Promise<'saved' | 'cancelled'> => {
    if (!noImageMode && !imageSrc) return Promise.resolve<'cancelled'>('cancelled');
    return new Promise<'saved' | 'cancelled'>((resolve, reject) => {
      loadImages(imageSrc, getCurrentConfig().backgroundValue, async (img) => {
        try {
          const canvas = document.createElement('canvas');
          renderCanvas(canvas, img, getCurrentConfig());
          const mime = exportFormat === 'jpeg' ? 'image/jpeg' : exportFormat === 'webp' ? 'image/webp' : 'image/png';
          const base64Data = canvas.toDataURL(mime, jpegQuality / 100);

          if (!checkOgSizeLimit(base64Data)) {
            resolve('cancelled');
            return;
          }

          const sizeInKb = base64Data ? (base64Data.length * 0.75) / 1024 : 0;
          const config = getCurrentConfig();
          const selectedPreset = config.selectedPreset || '';
          const isOgPreset = selectedPreset && (selectedPreset.includes('OG') || selectedPreset.includes('Link'));
          const suffix = (isOgPreset && sizeInKb > 300) ? 'Tip: Keep Open Graph images under 300KB for best link preview performance.' : '';

          const docName = ensureDocumentName();
          if (window.snapFrameAPI) {
            const saved = await window.snapFrameAPI.saveFile(base64Data, exportFormat, jpegQuality, compressionMode, docName);
            if (!saved) {
              resolve('cancelled');
              return;
            }
          } else {
            const link = document.createElement('a');
            const ext = exportFormat === 'jpeg' ? 'jpg' : exportFormat === 'webp' ? 'webp' : 'png';
            link.download = `${docName}.${ext}`;
            link.href = base64Data;
            link.click();
          }

          onExportSuccess?.();
          trackFeature(exportFeatureByFormat[exportFormat]);
          if (suffix) setTimeout(() => notify?.(`Exported. ${suffix}`, 6000), 0);
          resolve('saved');
        } catch (err) {
          console.error('Export failed:', err);
          trackFeature('err_export');
          reject(err);
        }
      });
    });
  };

  return {
    exportFormat,
    setExportFormat,
    jpegQuality,
    setJpegQuality,
    compressionMode,
    setCompressionMode,
    copyBeautifiedImage,
    triggerExport,
    saveToGallery,
    exportBeforeAfter,
    copyBeforeAfter,
  };
}
