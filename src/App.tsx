import { useState, useEffect } from 'react';
import { PromptInput } from './components/PromptInput';
import { ComponentCard } from './components/ComponentCard';
import { useComponentGenerator } from './hooks/useComponentGenerator';
import { usePersistentState } from './hooks/usePersistentState';
import { addToHistory } from './utils/promptHistory';
import { reviveProvider, reviveString, reviveStringArray } from './utils/revivers';
import type { Provider } from './types';
import './App.css';

const PROVIDER_CONFIG = {
  anthropic: { label: 'Anthropic', placeholder: 'sk-ant-...' },
  google: { label: 'Google', placeholder: 'AIza...' },
} as const;

function App() {
  const [apiKey, setApiKey] = usePersistentState('rcg:apiKey', '', reviveString);
  const [showKey, setShowKey] = useState(false);
  const [provider, setProvider] = usePersistentState<Provider>(
    'rcg:provider',
    'google',
    reviveProvider,
  );
  const [promptHistory, setPromptHistory] = usePersistentState<string[]>(
    'rcg:promptHistory',
    [],
    reviveStringArray,
  );
  const [envKeys, setEnvKeys] = useState<Record<Provider, boolean>>({
    anthropic: false,
    google: false,
  });
  const { components, isLoading, error, generate, removeComponent, clearAll } =
    useComponentGenerator();

  useEffect(() => {
    fetch('/api/config')
      .then((res) => res.json())
      .then((data) => setEnvKeys(data.envKeys))
      .catch(() => {});
  }, []);

  const hasEnvKey = envKeys[provider];

  const handleGenerate = (prompt: string) => {
    if (!apiKey.trim() && !hasEnvKey) {
      alert(`${PROVIDER_CONFIG[provider].label} API 키를 입력하거나 .env에 설정해주세요.`);
      return;
    }
    setPromptHistory((prev) => addToHistory(prev, prompt));
    generate(prompt, apiKey || undefined, provider);
  };

  const handleProviderChange = (newProvider: Provider) => {
    setProvider(newProvider);
    setApiKey('');
  };

  const activeProvider = PROVIDER_CONFIG[provider].label;

  return (
    <div className="app">
      <header className="window app-header">
        <div className="titlebar">
          <span className="titlebar-icon" aria-hidden="true">
            RC
          </span>
          <span>React Component Generator</span>
        </div>
        <div className="window-body">
          <div className="brand-mark" aria-hidden="true">
            RC
          </div>
          <div className="header-copy">
            <h1>프롬프트로 만드는 UI 워크벤치</h1>
            <p>요청을 입력하고, 생성된 React 컴포넌트를 바로 미리보고 코드로 확인합니다.</p>
          </div>
        </div>
      </header>

      <main className="workspace">
        <section className="window composer-panel" aria-label="컴포넌트 생성">
          <PromptInput
            onGenerate={handleGenerate}
            isLoading={isLoading}
            history={promptHistory}
            onClearHistory={() => setPromptHistory([])}
          />
        </section>

        <aside className="window settings-panel" aria-label="실행 설정">
          <div className="titlebar">
            <h2>실행 설정</h2>
          </div>
          <div className="window-body">
            <div className="provider-select">
              <label htmlFor="provider">Provider</label>
              <select
                id="provider"
                value={provider}
                onChange={(e) => handleProviderChange(e.target.value as Provider)}
              >
                {Object.entries(PROVIDER_CONFIG).map(([key, { label }]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="api-key-input">
              <label htmlFor="api-key">API Key</label>
              <div className="api-key-field">
                <input
                  id="api-key"
                  type={showKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={
                    hasEnvKey
                      ? '서버 키 사용 중 (직접 입력으로 덮어쓰기 가능)'
                      : PROVIDER_CONFIG[provider].placeholder
                  }
                />
                <button
                  className="btn-toggle-key"
                  onClick={() => setShowKey(!showKey)}
                  type="button"
                >
                  {showKey ? '숨기기' : '보기'}
                </button>
              </div>
              <p className={`key-status ${hasEnvKey ? 'key-status--ready' : ''}`}>
                {hasEnvKey
                  ? '.env 키가 연결되어 있습니다.'
                  : '직접 입력하거나 서버 환경변수를 설정하세요.'}
              </p>
            </div>
          </div>
        </aside>
      </main>

      {error && (
        <div className="error-banner" role="alert">
          <p>{error}</p>
        </div>
      )}

      <section className="results-section">
        {components.length > 0 && (
          <div className="results-header">
            <h2>생성된 컴포넌트</h2>
            <button className="btn-clear" onClick={clearAll}>
              전체 삭제
            </button>
          </div>
        )}

        {components.length === 0 && !isLoading && (
          <div className="window empty-state">
            <div className="titlebar">
              <span>안내</span>
            </div>
            <div className="window-body">
              <div className="empty-icon" aria-hidden="true">
                i
              </div>
              <div className="empty-copy">
                <h2>새 컴포넌트를 생성해보세요.</h2>
                <p>
                  만들고 싶은 UI를 입력하고 <kbd>Ctrl</kbd> + <kbd>Enter</kbd>를 누르면
                  이곳에 결과가 쌓입니다.
                </p>
              </div>
            </div>
          </div>
        )}

        {isLoading && (
          <div className="window loading-card" role="status">
            <div className="titlebar">
              <span>처리 중</span>
            </div>
            <div className="window-body">
              <p>컴포넌트를 생성하고 있습니다...</p>
              <div className="loading-bar" aria-hidden="true">
                <div className="loading-bar-fill" />
              </div>
            </div>
          </div>
        )}

        <div className="results-grid">
          {components.map((component) => (
            <ComponentCard
              key={component.id}
              component={component}
              onRemove={removeComponent}
              onRegenerate={handleGenerate}
              isLoading={isLoading}
            />
          ))}
        </div>
      </section>

      <footer className="statusbar" aria-label="현재 작업 상태">
        <span className="statusbar-brand">RC</span>
        <span className="statusbar-cell">Provider: {activeProvider}</span>
        <span className="statusbar-cell">컴포넌트 {components.length}개</span>
        <span className="statusbar-cell statusbar-cell--grow statusbar-cell--hide-sm">
          {isLoading ? '생성 중...' : '대기 중'}
        </span>
      </footer>
    </div>
  );
}

export default App;
