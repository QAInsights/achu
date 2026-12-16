import { useEffect, useRef, useState } from 'react';
import { AppProvider, useAppContext } from './AppContext';
import { GalleryProvider, useGalleryContext } from './contexts/GalleryContext';
import { BurstPackProvider, useBurstPackContext } from './contexts/BurstPackContext';
import BurstPackModal from './components/burst/BurstPackModal';
import StitchModal from './components/StitchModal';
import Sidebar from './components/Sidebar';
import SecondarySidebar from './components/SecondarySidebar';
import WorkspaceToolbar from './components/WorkspaceToolbar';
import CanvasPreview from './components/CanvasPreview';
import WorkspaceFooter from './components/WorkspaceFooter';
import GalleryView from './components/GalleryView';
import PromptModal from './components/PromptModal';
import SettingsModal from './components/SettingsModal';
import HelpModal from './components/HelpModal';
import OnboardingTour from './components/OnboardingTour';
import ShareAchuPrompt from './components/ShareAchuPrompt';
import logoUrl from '../../assets/logo.svg';
import { MIN_WORKSPACE_WIDTH } from './utils/layoutUtils';

function AppContent() {
  const { handleDragOver, handleDragLeave, handleDrop, sidebarVisible, fileInputRef, handleHTMLFileInput, onImageLoaded, sidebarPosition, secondarySidebarVisible, setSecondarySidebarVisible, secondarySidebarPosition, shareAchuPromptOpen, setShareAchuPromptOpen, galleryToast } = useAppContext();
  const { toast: burstToast } = useBurstPackContext();
  const [stitchOpen, setStitchOpen] = useState(false);
  const workspaceRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!sidebarVisible || !secondarySidebarVisible || !workspaceRef.current || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width < MIN_WORKSPACE_WIDTH) setSecondarySidebarVisible(false);
    });
    observer.observe(workspaceRef.current);
    return () => observer.disconnect();
  }, [sidebarVisible, secondarySidebarVisible, setSecondarySidebarVisible]);
  const { galleryVisible, closeGallery } = useGalleryContext();
  const isFrameless = window.snapFrameAPI && (window.snapFrameAPI.platform === 'win32' || window.snapFrameAPI.platform === 'darwin');
  const platformClass = window.snapFrameAPI ? `platform-${window.snapFrameAPI.platform}` : '';
  const collapsedClass = (!sidebarVisible && !secondarySidebarVisible) ? 'sidebar-collapsed' : '';
  const positionClass = sidebarPosition === 'right' ? 'sidebar-right-aligned' : 'sidebar-left-aligned';

  return (
    <div className={`app-container app-load ${platformClass} ${collapsedClass} ${positionClass}`} onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop}>
      {secondarySidebarPosition === 'left' && <SecondarySidebar />}
      {sidebarPosition === 'left' && <Sidebar />}
      <div className="workspace" ref={workspaceRef}>
        {isFrameless && (
          <div className="workspace-titlebar">
            <div className="workspace-titlebar-brand">
              <img src={logoUrl} alt="achu" className="workspace-titlebar-logo" />
              <span>achu</span>
            </div>
          </div>
        )}
        <WorkspaceToolbar onOpenStitch={() => setStitchOpen(true)} />
        {galleryVisible ? (
          <GalleryView />
        ) : (
          <>
            <CanvasPreview />
            <WorkspaceFooter />
          </>
        )}
      </div>
      {sidebarPosition === 'right' && <Sidebar />}
      {secondarySidebarPosition === 'right' && <SecondarySidebar />}
      <PromptModal />
      <SettingsModal />
      <HelpModal />
      <BurstPackModal />
      <StitchModal open={stitchOpen} onClose={() => setStitchOpen(false)} onImport={src => { onImageLoaded(src); closeGallery(); }} />
      <OnboardingTour />
      <ShareAchuPrompt open={shareAchuPromptOpen} onClose={() => setShareAchuPromptOpen(false)} />
      {(galleryToast || burstToast) && (
        <div className="gallery-toast" role="status" aria-live="polite">{galleryToast || burstToast}</div>
      )}
      <input
        type="file"
        ref={fileInputRef as any}
        style={{ display: 'none' }}
        accept="image/*"
        onChange={handleHTMLFileInput}
      />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <GalleryProvider>
        <BurstPackProvider>
          <AppContent />
        </BurstPackProvider>
      </GalleryProvider>
    </AppProvider>
  );
}
