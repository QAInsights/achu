import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import PresetSelector from '../src/renderer/components/PresetSelector';
import { makeFullMockContext } from './shared';

vi.mock('../src/renderer/AppContext', () => ({
  useAppContext: () => mockContext,
}));

let mockContext: ReturnType<typeof makeFullMockContext>;

beforeEach(() => {
  localStorage.clear();
  mockContext = {
    ...makeFullMockContext(),
    setAspectRatio: vi.fn(),
    setCanvasWidth: vi.fn(),
    setCanvasHeight: vi.fn(),
    setSelectedPreset: vi.fn(),
    pushHistory: vi.fn(),
    getCurrentConfig: vi.fn(() => ({ selectedPreset: '' })),
  };
});

describe('PresetSelector', () => {
  it('renders with placeholder when no preset selected', () => {
    render(<PresetSelector />);
    expect(screen.getByText('Select platform preset...')).toBeInTheDocument();
  });

  it('opens dropdown and shows search input when clicked', () => {
    render(<PresetSelector />);
    const trigger = screen.getByText('Select platform preset...');
    fireEvent.click(trigger);
    
    expect(screen.getByPlaceholderText('Search platforms, assets or sizes...')).toBeInTheDocument();
  });

  it('filters presets based on search query', () => {
    render(<PresetSelector />);
    fireEvent.click(screen.getByText('Select platform preset...'));
    
    const searchInput = screen.getByPlaceholderText('Search platforms, assets or sizes...');
    fireEvent.change(searchInput, { target: { value: 'YouTube Video' } });
    
    expect(screen.getByText('Video Thumbnail')).toBeInTheDocument();
    expect(screen.queryByText('Stories & Reels')).not.toBeInTheDocument();
  });

  it('does not show a Favorites label when there are no favorites', () => {
    render(<PresetSelector />);
    fireEvent.click(screen.getByText('Select platform preset...'));

    expect(screen.queryByText('Favorites')).not.toBeInTheDocument();
  });

  it('adds a favorite without selecting the preset or closing the dropdown', () => {
    render(<PresetSelector />);
    fireEvent.click(screen.getByText('Select platform preset...'));

    const row = screen.getByText('Video Thumbnail').closest('.preset-item');
    expect(row).not.toBeNull();
    fireEvent.click(within(row as HTMLElement).getByRole('button', { name: 'Add to favorites' }));

    const list = document.querySelector('.preset-list')!;
    const children = Array.from(list.children);
    const favoriteRow = screen.getByText('Video Thumbnail').closest('.preset-item') as HTMLElement;
    const allPresetsLabel = screen.getByText('All presets');

    expect(screen.getByText('Favorites')).toBeInTheDocument();
    expect(screen.getAllByText('Video Thumbnail')).toHaveLength(1);
    expect(children.indexOf(favoriteRow)).toBeLessThan(children.indexOf(allPresetsLabel));
    expect(mockContext.setSelectedPreset).not.toHaveBeenCalled();
    expect(screen.getByPlaceholderText('Search platforms, assets or sizes...')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('snapframe-user-defaults')!).favoritePresets).toContain('YouTube - Video Thumbnail');
  });

  it('shows pre-seeded favorites at the top when opened', () => {
    localStorage.setItem('snapframe-user-defaults', JSON.stringify({
      favoritePresets: ['YouTube - Video Thumbnail'],
    }));
    render(<PresetSelector />);
    fireEvent.click(screen.getByText('Select platform preset...'));

    const children = Array.from(document.querySelector('.preset-list')!.children);
    expect(children[0]).toHaveTextContent('Favorites');
    expect(children[1]).toHaveClass('preset-item');
    expect(children[1]).toHaveTextContent('Video Thumbnail');
    expect(children[2]).toHaveTextContent('All presets');
  });

  it('resyncs favorites from storage when reopened after defaults are cleared', () => {
    localStorage.setItem('snapframe-user-defaults', JSON.stringify({
      favoritePresets: ['YouTube - Video Thumbnail'],
    }));
    render(<PresetSelector />);
    const trigger = screen.getByText('Select platform preset...');

    fireEvent.click(trigger);
    expect(screen.getByText('Favorites')).toBeInTheDocument();
    fireEvent.click(trigger);
    localStorage.clear();
    fireEvent.click(trigger);

    expect(screen.queryByText('Favorites')).not.toBeInTheDocument();
    const row = screen.getByText('Video Thumbnail').closest('.preset-item');
    expect(row).not.toBeNull();
    fireEvent.click(within(row as HTMLElement).getByRole('button', { name: 'Add to favorites' }));

    expect(screen.getByText('Favorites')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('snapframe-user-defaults')!).favoritePresets).toContain('YouTube - Video Thumbnail');
  });

  it('removes the section labels when the last favorite is removed', () => {
    localStorage.setItem('snapframe-user-defaults', JSON.stringify({
      favoritePresets: ['YouTube - Video Thumbnail'],
    }));
    render(<PresetSelector />);
    fireEvent.click(screen.getByText('Select platform preset...'));

    const row = screen.getByText('Video Thumbnail').closest('.preset-item') as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { name: 'Remove from favorites' }));

    expect(screen.queryByText('Favorites')).not.toBeInTheDocument();
    expect(screen.queryByText('All presets')).not.toBeInTheDocument();
  });

  it('keeps focus on the star button while starring and unstarring', () => {
    render(<PresetSelector />);
    fireEvent.click(screen.getByText('Select platform preset...'));

    const row = screen.getByText('Video Thumbnail').closest('.preset-item') as HTMLElement;
    const star = within(row).getByRole('button', { name: 'Add to favorites' });
    star.focus();
    expect(document.activeElement).toBe(star);

    fireEvent.click(star);
    expect(document.activeElement).toBe(star);
    expect(star).toHaveAttribute('aria-label', 'Remove from favorites');

    fireEvent.click(star);
    expect(document.activeElement).toBe(star);
    expect(star).toHaveAttribute('aria-label', 'Add to favorites');
  });

  it('does not show Favorites when a search matches none of the favorites', () => {
    localStorage.setItem('snapframe-user-defaults', JSON.stringify({
      favoritePresets: ['YouTube - Video Thumbnail'],
    }));
    render(<PresetSelector />);
    fireEvent.click(screen.getByText('Select platform preset...'));
    fireEvent.change(screen.getByPlaceholderText('Search platforms, assets or sizes...'), {
      target: { value: 'LinkedIn' },
    });

    expect(screen.queryByText('Favorites')).not.toBeInTheDocument();
    expect(document.querySelectorAll('.preset-item').length).toBeGreaterThan(0);
  });

  it('selects a preset when its row body is clicked and sets state and history', () => {
    render(<PresetSelector />);
    fireEvent.click(screen.getByText('Select platform preset...'));
    
    const searchInput = screen.getByPlaceholderText('Search platforms, assets or sizes...');
    fireEvent.change(searchInput, { target: { value: 'YouTube Video' } });
    
    fireEvent.click(screen.getByText('Video Thumbnail'));
    
    expect(mockContext.setAspectRatio).toHaveBeenCalledWith('Custom');
    expect(mockContext.setCanvasWidth).toHaveBeenCalledWith(1280);
    expect(mockContext.setCanvasHeight).toHaveBeenCalledWith(720);
    expect(mockContext.setSelectedPreset).toHaveBeenCalledWith('YouTube - Video Thumbnail');
    expect(mockContext.pushHistory).toHaveBeenCalled();
  });

  it('displays selected preset and shows clear button', () => {
    mockContext.selectedPreset = 'YouTube - Video Thumbnail';
    render(<PresetSelector />);
    
    expect(screen.getByText('YouTube')).toBeInTheDocument();
    expect(screen.getByText('Video Thumbnail')).toBeInTheDocument();
    
    const clearBtn = screen.getByTitle('Clear preset selection');
    expect(clearBtn).toBeInTheDocument();
    
    fireEvent.click(clearBtn);
    expect(mockContext.setSelectedPreset).toHaveBeenCalledWith('');
    expect(mockContext.setAspectRatio).toHaveBeenCalledWith('Auto');
  });
});
