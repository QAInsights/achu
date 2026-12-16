import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';

const { mockTrackFeature, mockDownsampleImageForOcr } = vi.hoisted(() => ({
  mockTrackFeature: vi.fn(),
  mockDownsampleImageForOcr: vi.fn(),
}));

vi.mock('../src/renderer/utils/telemetry', () => ({
  trackFeature: mockTrackFeature,
}));

vi.mock('../src/renderer/hooks/useConnectionPoll', () => ({
  useConnectionPoll: () => [false, vi.fn()],
}));

vi.mock('../src/renderer/utils/modelsDevUtils', () => ({
  fetchAndParseModels: vi.fn().mockResolvedValue({ openai: [], google: [], claude: [] }),
  DEFAULT_OPENAI_MODELS: [{ value: 'gpt-6.1-terra', label: 'GPT-6.1 Terra (Default)' }],
  DEFAULT_GEMINI_MODELS: [{ value: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Default)' }],
  DEFAULT_CLAUDE_MODELS: [{ value: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 (Default)' }],
}));

vi.mock('../src/renderer/utils/privacyGuardUtils', () => ({
  downsampleImageForOcr: mockDownsampleImageForOcr,
}));

vi.mock('../src/renderer/canvasRenderer', () => ({
  renderCanvas: vi.fn(),
  preloadBgImage: vi.fn(),
}));

import { useIssueAgent } from '../src/renderer/hooks/useIssueAgent';

describe('useIssueAgent telemetry', () => {
  beforeEach(() => {
    mockTrackFeature.mockClear();
    localStorage.clear();
    mockDownsampleImageForOcr.mockResolvedValue({
      dataUrl: 'data:image/png;base64,encoded',
      width: 1,
      height: 1,
    });
    window.snapFrameAPI = {
      generateAIResponse: vi.fn().mockResolvedValue(JSON.stringify({ title: 'Bug', severity: 'low' })),
    };
  });

  it('records a fixed provider key after successful generation', async () => {
    const { result } = renderHook(() => useIssueAgent(
      'data:image/png;base64,encoded',
      false,
      () => ({} as any),
      vi.fn(),
    ));

    await act(async () => {
      await result.current.generateIssue();
    });

    expect(mockTrackFeature).toHaveBeenCalledWith('ai_issue_ollama');
  });

  it('does not record a provider key for an unknown provider', async () => {
    const { result } = renderHook(() => useIssueAgent(
      'data:image/png;base64,encoded',
      false,
      () => ({} as any),
      vi.fn(),
    ));
    act(() => result.current.setAiProvider('unknown' as any));

    await act(async () => {
      await result.current.generateIssue();
    });

    expect(mockTrackFeature).not.toHaveBeenCalled();
  });

  it('notifies when publishing an issue to GitHub fails', async () => {
    const notify = vi.fn();
    const { result } = renderHook(() => useIssueAgent(
      'data:image/png;base64,encoded',
      false,
      () => ({} as any),
      vi.fn(),
      notify,
    ));
    act(() => result.current.setIssuePayload({} as any));

    await act(async () => {
      await result.current.pushIssueToGitHub();
    });

    expect(notify).toHaveBeenCalledWith(
      'GitHub Publish Failed: GitHub Personal Access Token (PAT) is missing. Add it in settings.',
      4000
    );
  });
});

describe('useIssueAgent saved model migration', () => {
  const legacyModels = [
    ['openaiModel', 'gpt-4o-mini', 'gpt-6.1-terra'],
    ['openaiModel', 'gpt-4o', 'gpt-6.1-terra'],
    ['openaiModel', 'o1-mini', 'gpt-6.1-terra'],
    ['openaiModel', 'o3-mini', 'gpt-6.1-terra'],
    ['googleModel', 'gemini-2.5-flash', 'gemini-3.8-flash'],
    ['googleModel', 'gemini-2.5-pro', 'gemini-3.8-flash'],
    ['googleModel', 'gemini-1.5-flash', 'gemini-3.8-flash'],
    ['googleModel', 'gemini-1.5-pro', 'gemini-3.8-flash'],
    ['claudeModel', 'claude-3-5-sonnet-latest', 'claude-sonnet-5-5'],
    ['claudeModel', 'claude-3-7-sonnet-latest', 'claude-sonnet-5-5'],
    ['claudeModel', 'claude-3-5-opus-latest', 'claude-sonnet-5-5'],
    ['claudeModel', 'claude-3-5-haiku-latest', 'claude-sonnet-5-5'],
  ] as const;

  it.each(legacyModels)('migrates saved %s value %s', (key, oldModel, newModel) => {
    localStorage.setItem('snapframe-user-defaults', JSON.stringify({ [key]: oldModel }));

    const { result } = renderHook(() => useIssueAgent(null, false, () => ({} as any), vi.fn()));

    expect(result.current[key]).toBe(newModel);
    expect(JSON.parse(localStorage.getItem('snapframe-user-defaults')!)[key]).toBe(newModel);
  });

  it('preserves custom model ids', () => {
    localStorage.setItem('snapframe-user-defaults', JSON.stringify({
      openaiModel: 'org/custom-openai',
      googleModel: 'custom-gemini',
      claudeModel: 'custom-claude',
    }));

    const { result } = renderHook(() => useIssueAgent(null, false, () => ({} as any), vi.fn()));

    expect(result.current.openaiModel).toBe('org/custom-openai');
    expect(result.current.googleModel).toBe('custom-gemini');
    expect(result.current.claudeModel).toBe('custom-claude');
  });
});
