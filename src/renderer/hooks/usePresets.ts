import { useState, useRef } from 'react';
import { RenderConfig, Annotation, RedactionItem, preloadBgImage } from '../canvasRenderer';
import { trackFeature } from '../utils/telemetry';

export function usePresets(
  setImageSrc: React.Dispatch<React.SetStateAction<string | null>>,
  setNoImageMode: React.Dispatch<React.SetStateAction<boolean>>,
  setAnnotations: React.Dispatch<React.SetStateAction<Annotation[]>>,
  backgroundType: 'gradient' | 'color' | 'blur' | 'mesh' | 'shader',
  setBackgroundType: React.Dispatch<React.SetStateAction<'gradient' | 'color' | 'blur' | 'mesh' | 'shader'>>,
  backgroundValue: string,
  setBackgroundValue: React.Dispatch<React.SetStateAction<string>>,
  getCurrentConfig: () => RenderConfig,
  pushHistory: (config: any) => void,
  setRedactions?: React.Dispatch<React.SetStateAction<RedactionItem[]>>,
  setBgGrain?: React.Dispatch<React.SetStateAction<number>>,
  setLightRaysStyle?: React.Dispatch<React.SetStateAction<'none' | 'diagonal' | 'spotlight' | 'aurora'>>,
  setLightRaysOpacity?: React.Dispatch<React.SetStateAction<number>>,
  setLightRaysAngle?: React.Dispatch<React.SetStateAction<number>>,
  setLightRaysCount?: React.Dispatch<React.SetStateAction<number>>,
  setLightRaysSourceX?: React.Dispatch<React.SetStateAction<number>>,
  setLightRaysSourceY?: React.Dispatch<React.SetStateAction<number>>,
  handlePasteImage?: (src: string) => void,
  notify?: (message: string, duration?: number) => void,
  /** Mints the identity for the new document and returns it. */
  onNewDocument?: () => string
) {
  const [customPresets, setCustomPresets] = useState<any[]>([]);
  const [newPresetName, setNewPresetName] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const onImageLoaded = (src: string) => {
    // A new source image is a new document: mint a fresh name and record it on
    // the snapshot so undo/redo can always pair the image with its project.
    const documentName = onNewDocument?.();
    setImageSrc(src);
    setNoImageMode(false);
    setAnnotations([]);
    if (setRedactions) setRedactions([]);
    pushHistory({
      ...getCurrentConfig(),
      imageSrc: src,
      annotations: [],
      redactions: [],
      noImage: false,
      ...(documentName ? { documentName } : {}),
    });
  };

  const selectFile = async () => {
    if (window.snapFrameAPI) {
      const imgData = await window.snapFrameAPI.openFile();
      if (imgData) {
        onImageLoaded(imgData);
        trackFeature('image_open');
      }
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleHTMLFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          onImageLoaded(event.target.result as string);
          trackFeature('image_open');
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const pasteFromClipboard = async () => {
    if (window.snapFrameAPI) {
      const dataUrl = await window.snapFrameAPI.readImageFromClipboard();
      if (dataUrl) {
        if (handlePasteImage) {
          handlePasteImage(dataUrl);
        } else {
          onImageLoaded(dataUrl);
        }
        trackFeature('paste_clipboard');
      } else {
        notify?.('No image found in clipboard.', 4000);
      }
    }
  };

  const saveCustomPreset = () => {
    if (!newPresetName.trim()) return;
    const newPreset = {
      id: `custom-${Date.now()}`,
      name: newPresetName,
      gradient: backgroundType === 'gradient' ? backgroundValue : undefined,
      color: backgroundType === 'color' ? backgroundValue : undefined,
      type: backgroundType === 'gradient' ? 'gradient' : 'color',
    };
    const updated = [...customPresets, newPreset];
    setCustomPresets(updated);
    setNewPresetName('');
  };

  const deleteCustomPreset = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCustomPresets(customPresets.filter(p => p.id !== id));
  };

  const selectBackgroundPreset = (preset: any) => {
    setBackgroundType(preset.type);
    const gradientValue = preset.gradient || preset.color;
    setBackgroundValue(gradientValue);

    // Pre-warm bgImageCache immediately so export doesn't race against image load
    if (preset.type === 'gradient' && gradientValue) {
      const urlPattern = /url\(['"]?([^'"()]+)['"]?\)/g;
      let m;
      while ((m = urlPattern.exec(gradientValue)) !== null) {
        preloadBgImage(m[1], () => {});
      }
    }
    
    const grain = preset.bgGrain ?? 0;
    const style = preset.lightRaysStyle ?? 'none';
    const opacity = preset.lightRaysOpacity ?? 30;
    const angle = preset.lightRaysAngle ?? 135;
    const count = preset.lightRaysCount ?? 4;
    const sourceX = preset.lightRaysSourceX ?? 50;
    const sourceY = preset.lightRaysSourceY ?? 0;

    if (setBgGrain) setBgGrain(grain);
    if (setLightRaysStyle) setLightRaysStyle(style);
    if (setLightRaysOpacity) setLightRaysOpacity(opacity);
    if (setLightRaysAngle) setLightRaysAngle(angle);
    if (setLightRaysCount) setLightRaysCount(count);
    if (setLightRaysSourceX) setLightRaysSourceX(sourceX);
    if (setLightRaysSourceY) setLightRaysSourceY(sourceY);

    pushHistory({
      ...getCurrentConfig(),
      backgroundType: preset.type,
      backgroundValue: preset.gradient || preset.color,
      bgGrain: grain,
      lightRaysStyle: style,
      lightRaysOpacity: opacity,
      lightRaysAngle: angle,
      lightRaysCount: count,
      lightRaysSourceX: sourceX,
      lightRaysSourceY: sourceY,
    });
    trackFeature('preset_apply');
  };

  return {
    customPresets,
    setCustomPresets,
    newPresetName,
    setNewPresetName,
    fileInputRef,
    onImageLoaded,
    selectFile,
    handleHTMLFileInput,
    pasteFromClipboard,
    saveCustomPreset,
    deleteCustomPreset,
    selectBackgroundPreset
  };
}
