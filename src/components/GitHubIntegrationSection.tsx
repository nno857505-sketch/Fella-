import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FolderGit2,
  GitBranch,
  GitCommit,
  LogOut,
  Plus,
  RefreshCw,
  Star,
  UploadCloud,
} from 'lucide-react';
import { buildPortalJsonSnapshot, buildPortalReadmeMarkdown } from '../data/lyceumData';
import { isTrustedOAuthOrigin } from '../lib/oauthOrigin';

interface GitHubUser {
  login: string;
  name: string;
  avatarUrl: string;
  htmlUrl: string;
}

interface GitHubRepoSummary {
  id: number;
  name: string;
  fullName: string;
  owner: string;
  isPrivate: boolean;
  htmlUrl: string;
  description: string | null;
  defaultBranch: string;
  stars: number;
  updatedAt: string;
}

interface GitHubRepoDetail {
  fullName: string;
  name: string;
  owner: string;
  ownerAvatar: string;
  description: string | null;
  htmlUrl: string;
  stars: number;
  forks: number;
  openIssues: number;
  defaultBranch: string;
  language: string | null;
  pushedAt: string;
  isPrivate: boolean;
  commits: Array<{
    sha: string;
    message: string;
    author: string;
    date: string;
    url: string;
  }>;
}

function parseRepoInput(raw: string): { owner: string; repo: string } | null {
  const cleaned = raw
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  const parts = cleaned.split('/');
  if (parts.length < 2) return null;
  const owner = parts[0]?.trim();
  const repo = parts[1]?.trim();
  if (!owner || !repo) return null;
  return { owner, repo };
}

interface GitHubIntegrationSectionProps {
  defaultGithubRepo?: string;
}

export function GitHubIntegrationSection({
  defaultGithubRepo = '',
}: GitHubIntegrationSectionProps) {
  const [oauthConfigured, setOauthConfigured] = useState<boolean>(false);
  const [callbackUrl, setCallbackUrl] = useState<string>('');
  const [connected, setConnected] = useState<boolean>(false);
  const [ghUser, setGhUser] = useState<GitHubUser | null>(null);
  const [userRepos, setUserRepos] = useState<GitHubRepoSummary[]>([]);
  const [connecting, setConnecting] = useState<boolean>(false);

  const [repoInput, setRepoInput] = useState<string>(() => {
    try {
      return localStorage.getItem('lyceum28-github-repo') || '';
    } catch {
      return '';
    }
  });
  const [repoDetail, setRepoDetail] = useState<GitHubRepoDetail | null>(null);
  const [loadingRepo, setLoadingRepo] = useState<boolean>(false);

  const [newRepoName, setNewRepoName] = useState<string>('lyceum-28-portal');
  const [creatingRepo, setCreatingRepo] = useState<boolean>(false);
  const [savingCode, setSavingCode] = useState<boolean>(false);
  const [syncingData, setSyncingData] = useState<boolean>(false);

  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
    url?: string;
  } | null>(null);
  const [copiedCallback, setCopiedCallback] = useState<boolean>(false);

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const loadRepoDetail = useCallback(async (rawInput: string) => {
    const parsed = parseRepoInput(rawInput);
    if (!parsed) {
      setStatusMessage({
        type: 'error',
        text: 'Введите адрес в формате владелец/репозиторий или ссылку https://github.com/owner/repo.',
      });
      return;
    }
    setLoadingRepo(true);
    setStatusMessage(null);
    try {
      const res = await fetch(
        `/api/github/repo-info?owner=${encodeURIComponent(parsed.owner)}&repo=${encodeURIComponent(parsed.repo)}`,
        { credentials: 'include' },
      );
      const data = await res.json();
      if (!res.ok) {
        setRepoDetail(null);
        setStatusMessage({ type: 'error', text: data.error || 'Не удалось загрузить репозиторий.' });
        return;
      }
      setRepoDetail(data as GitHubRepoDetail);
      try {
        localStorage.setItem('lyceum28-github-repo', `${parsed.owner}/${parsed.repo}`);
      } catch {
        // ignore storage errors
      }
    } catch {
      setStatusMessage({ type: 'error', text: 'Ошибка сети при обращении к GitHub.' });
    } finally {
      setLoadingRepo(false);
    }
  }, []);

  const fetchAuthenticatedProfile = useCallback(async () => {
    try {
      const statusRes = await fetch('/api/auth/status', { credentials: 'include' });
      if (!statusRes.ok) return;
      const { connected: isConn } = (await statusRes.json()) as { connected: boolean };
      setConnected(isConn);
      if (!isConn) {
        setGhUser(null);
        setUserRepos([]);
        return;
      }
      const [userRes, reposRes] = await Promise.all([
        fetch('/api/github/user', { credentials: 'include' }),
        fetch('/api/github/repos', { credentials: 'include' }),
      ]);
      if (userRes.ok) {
        setGhUser((await userRes.json()) as GitHubUser);
      }
      if (reposRes.ok) {
        const repos = (await reposRes.json()) as GitHubRepoSummary[];
        setUserRepos(repos);
      }
    } catch {
      // ignore initial auth probe errors
    }
  }, []);

  useEffect(() => {
    fetch('/api/auth/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg: { oauthConfigured: boolean; callbackUrl: string } | null) => {
        if (cfg) {
          setOauthConfigured(cfg.oauthConfigured);
          setCallbackUrl(cfg.callbackUrl);
        }
      })
      .catch(() => {});

    fetchAuthenticatedProfile();
  }, [fetchAuthenticatedProfile]);

  useEffect(() => {
    if (defaultGithubRepo && !repoInput.trim()) {
      setRepoInput(defaultGithubRepo);
      loadRepoDetail(defaultGithubRepo);
    } else if (repoInput.trim()) {
      loadRepoDetail(repoInput);
    }
  }, [defaultGithubRepo]); // sync when default repo arrives or on mount

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setStatusMessage({
          type: 'success',
          text: 'Аккаунт GitHub успешно подключён. Теперь можно выбрать или создать репозиторий и сохранить код.',
        });
        fetchAuthenticatedProfile();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setStatusMessage({
          type: 'error',
          text: event.data.error || 'Не удалось завершить вход через GitHub.',
        });
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [fetchAuthenticatedProfile, stopPolling]);

  const handleConnectGitHub = async (switchAccount = false) => {
    setStatusMessage(null);
    setConnecting(true);
    try {
      const response = await fetch(switchAccount ? '/api/auth/url?switch=1' : '/api/auth/url', {
        credentials: 'include',
      });
      const payload = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !payload.url) {
        setConnecting(false);
        setStatusMessage({
          type: 'error',
          text:
            payload.error ||
            'Настройте GITHUB_CLIENT_ID и GITHUB_CLIENT_SECRET в разделе Settings > Secrets.',
        });
        return;
      }

      const popup = window.open(payload.url, 'oauth_popup', 'width=620,height=720');
      if (!popup) {
        setConnecting(false);
        setStatusMessage({
          type: 'error',
          text: 'Браузер заблокировал всплывающее окно. Разрешите всплывающие окна для входа в GitHub.',
        });
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        await fetchAuthenticatedProfile();
      }, 500);
    } catch {
      setConnecting(false);
      setStatusMessage({ type: 'error', text: 'Ошибка при запуске авторизации GitHub.' });
    }
  };

  const handleCopyCallbackUrl = async () => {
    if (!callbackUrl) return;
    try {
      await navigator.clipboard.writeText(callbackUrl);
      setCopiedCallback(true);
      window.setTimeout(() => setCopiedCallback(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    setConnected(false);
    setGhUser(null);
    setUserRepos([]);
    setStatusMessage({ type: 'info', text: 'Сессия GitHub завершена.' });
  };

  const handleCreateRepository = async () => {
    if (!newRepoName.trim()) return;
    setCreatingRepo(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/github/create-repo', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newRepoName.trim(), isPrivate: false }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMessage({ type: 'error', text: data.error || 'Не удалось создать репозиторий.' });
        return;
      }
      setRepoInput(data.fullName);
      await fetchAuthenticatedProfile();
      await loadRepoDetail(data.fullName);
      setStatusMessage({
        type: 'success',
        text: `Репозиторий ${data.fullName} создан на GitHub! Теперь можно сохранить в него код портала.`,
        url: data.htmlUrl,
      });
    } catch {
      setStatusMessage({ type: 'error', text: 'Ошибка при создании репозитория.' });
    } finally {
      setCreatingRepo(false);
    }
  };

  const handleSaveProjectCode = async () => {
    const parsed = parseRepoInput(repoInput);
    if (!parsed) {
      setStatusMessage({ type: 'error', text: 'Сначала выберите или укажите репозиторий GitHub.' });
      return;
    }
    setSavingCode(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/github/save-project', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          owner: parsed.owner,
          repo: parsed.repo,
          commitMessage: 'Сохранение кода портала Лицея №28',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMessage({ type: 'error', text: data.error || 'Не удалось сохранить код.' });
        return;
      }
      await loadRepoDetail(`${parsed.owner}/${parsed.repo}`);
      setStatusMessage({
        type: 'success',
        text: `Код проекта (${data.filesCount} файлов) сохранён в GitHub одним коммитом.`,
        url: data.commitUrl,
      });
    } catch {
      setStatusMessage({ type: 'error', text: 'Ошибка сети при сохранении кода в GitHub.' });
    } finally {
      setSavingCode(false);
    }
  };

  const handleSyncPortalData = async () => {
    const parsed = parseRepoInput(repoInput);
    if (!parsed) {
      setStatusMessage({ type: 'error', text: 'Укажите репозиторий в формате owner/repo.' });
      return;
    }
    setSyncingData(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/github/sync', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          owner: parsed.owner,
          repo: parsed.repo,
          readmeContent: buildPortalReadmeMarkdown(),
          dataJson: buildPortalJsonSnapshot(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMessage({ type: 'error', text: data.error || 'Не удалось синхронизировать данные.' });
        return;
      }
      await loadRepoDetail(`${parsed.owner}/${parsed.repo}`);
      setStatusMessage({
        type: 'success',
        text: 'Снимок данных лицея (README.md и data/lyceum-28-portal.json) обновлён на GitHub.',
        url: data.dataUrl,
      });
    } catch {
      setStatusMessage({ type: 'error', text: 'Ошибка синхронизации данных с GitHub.' });
    } finally {
      setSyncingData(false);
    }
  };

  return (
    <section
      id="github"
      className="py-20 border-t border-slate-200/80 dark:border-slate-800/80"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between mb-10">
          <div>
            <p className="text-xs font-semibold tracking-widest uppercase text-sky-700 dark:text-sky-400">
              Репозиторий и резервное сохранение
            </p>
            <h2 className="mt-2 text-3xl md:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              Интеграция проекта с GitHub
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
              Скачайте готовый ZIP-архив кода для быстрой загрузки на GitHub или подключите свой
              аккаунт через OAuth для прямой синхронизации коммитов.
            </p>
          </div>

          <a
            href="/api/github/download-zip"
            download="lyceum-28-portal.zip"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-sky-700 text-white text-xs font-semibold hover:bg-slate-800 dark:hover:bg-sky-600 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Скачать весь код проекта (ZIP)
          </a>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left column: GitHub Auth & Repo Actions */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-slate-900 dark:bg-slate-800 text-white flex items-center justify-center shrink-0">
                  <FolderGit2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Аккаунт GitHub
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {connected && ghUser
                      ? `Подключён @${ghUser.login}`
                      : oauthConfigured
                        ? 'OAuth готов к подключению'
                        : 'Требуются ключи OAuth для записи'}
                  </p>
                </div>
              </div>

              {connected && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleConnectGitHub(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-sky-700 dark:text-sky-400 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Сменить
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Выйти
                  </button>
                </div>
              )}
            </div>

            {connected && ghUser ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-800">
                  <img
                    src={ghUser.avatarUrl}
                    alt={ghUser.name}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full object-cover"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {ghUser.name}
                    </p>
                    <a
                      href={ghUser.htmlUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-sky-700 dark:text-sky-400 hover:underline"
                    >
                      github.com/{ghUser.login} ↗
                    </a>
                  </div>
                </div>

                {userRepos.length > 0 && (
                  <div>
                    <label
                      htmlFor="gh-repo-select"
                      className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5"
                    >
                      Ваши репозитории на GitHub
                    </label>
                    <select
                      id="gh-repo-select"
                      value={repoInput}
                      onChange={(e) => {
                        setRepoInput(e.target.value);
                        if (e.target.value) loadRepoDetail(e.target.value);
                      }}
                      className="w-full px-3 py-2.5 text-sm rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                    >
                      <option value="">Выберите репозиторий...</option>
                      {userRepos.map((r) => (
                        <option key={r.id} value={r.fullName}>
                          {r.fullName} {r.isPrivate ? '(приватный)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                  <label
                    htmlFor="new-repo-name"
                    className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5"
                  >
                    Или создать новый репозиторий для лицея
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="new-repo-name"
                      type="text"
                      value={newRepoName}
                      onChange={(e) => setNewRepoName(e.target.value)}
                      placeholder="lyceum-28-portal"
                      className="flex-1 min-w-0 px-3 py-2 text-sm rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={handleCreateRepository}
                      disabled={creatingRepo}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {creatingRepo ? 'Создание...' : 'Создать'}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => handleConnectGitHub(false)}
                  disabled={connecting}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-900 dark:bg-sky-700 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-sky-600 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <FolderGit2 className="w-4 h-4" />
                  {connecting ? 'Ожидание авторизации...' : 'Подключить GitHub'}
                </button>

                <button
                  type="button"
                  onClick={() => handleConnectGitHub(true)}
                  disabled={connecting}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Выбрать другой аккаунт GitHub
                </button>

                {callbackUrl && (
                  <details
                    open={!oauthConfigured}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 space-y-2"
                  >
                    <summary className="font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                      Привязка нового GitHub (Callback URL для OAuth App)
                    </summary>
                    <div className="pt-2 space-y-2">
                      <p>
                        В настройках нового GitHub OAuth App укажите Authorization callback URL:
                      </p>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 p-1.5 rounded bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono-tabular text-[11px] break-all">
                          {callbackUrl}
                        </code>
                        <button
                          type="button"
                          onClick={handleCopyCallbackUrl}
                          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0 cursor-pointer"
                          title="Скопировать Callback URL"
                        >
                          {copiedCallback ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      <p>
                        Затем обновите <code className="font-mono-tabular">GITHUB_CLIENT_ID</code> и{' '}
                        <code className="font-mono-tabular">GITHUB_CLIENT_SECRET</code> в Settings →
                        Secrets.
                      </p>
                    </div>
                  </details>
                )}
              </div>
            )}

            {statusMessage && (
              <div
                role="status"
                className={`p-3.5 rounded-xl border text-xs leading-relaxed ${
                  statusMessage.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                    : statusMessage.type === 'error'
                      ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                      : 'bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-200'
                }`}
              >
                <p>{statusMessage.text}</p>
                {statusMessage.url && (
                  <a
                    href={statusMessage.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1.5 inline-flex items-center gap-1 font-semibold underline"
                  >
                    Открыть на GitHub <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Right column: Linked Repo Inspector + Save Code Actions */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
            <div>
              <label
                htmlFor="repo-link-input"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2"
              >
                Привязанный репозиторий проекта
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="repo-link-input"
                  type="text"
                  value={repoInput}
                  onChange={(e) => setRepoInput(e.target.value)}
                  placeholder="username/lyceum-28-portal или ссылка github.com/..."
                  className="flex-1 px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600/30"
                />
                <button
                  type="button"
                  onClick={() => loadRepoDetail(repoInput)}
                  disabled={loadingRepo}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingRepo ? 'animate-spin' : ''}`} />
                  {loadingRepo ? 'Загрузка...' : 'Проверить репозиторий'}
                </button>
              </div>
            </div>

            {connected && (
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleSaveProjectCode}
                  disabled={savingCode || !parseRepoInput(repoInput)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <Code2 className="w-4 h-4" />
                  {savingCode ? 'Сохранение кода...' : 'Сохранить весь код проекта в GitHub'}
                </button>

                <button
                  type="button"
                  onClick={handleSyncPortalData}
                  disabled={syncingData || !parseRepoInput(repoInput)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <UploadCloud className="w-4 h-4" />
                  {syncingData ? 'Синхронизация...' : 'Обновить JSON-данные лицея'}
                </button>
              </div>
            )}

            {repoDetail ? (
              <div className="border-t border-slate-100 dark:border-slate-800 pt-5 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <img
                      src={repoDetail.ownerAvatar}
                      alt={repoDetail.owner}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-800"
                    />
                    <div>
                      <a
                        href={repoDetail.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-base font-semibold text-slate-900 dark:text-slate-100 hover:text-sky-700 dark:hover:text-sky-400 inline-flex items-center gap-1.5"
                      >
                        {repoDetail.fullName}
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {repoDetail.description || 'Репозиторий портала Лицея №28'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400 font-mono-tabular">
                    <span className="inline-flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 text-amber-500" />
                      {repoDetail.stars}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <GitBranch className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                      {repoDetail.defaultBranch}
                    </span>
                    {repoDetail.language && <span>{repoDetail.language}</span>}
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                    Последние коммиты в репозитории
                  </h4>
                  {repoDetail.commits.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      В репозитории пока нет коммитов. Нажмите «Сохранить весь код проекта в GitHub».
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-hidden">
                      {repoDetail.commits.map((commit) => (
                        <li
                          key={commit.sha}
                          className="px-4 py-3 flex items-center justify-between gap-4 text-xs bg-slate-50/60 dark:bg-slate-950/50"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <GitCommit className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400 shrink-0" />
                            <a
                              href={commit.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-medium text-slate-800 dark:text-slate-200 hover:underline truncate"
                            >
                              {commit.message}
                            </a>
                          </div>
                          <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400 font-mono-tabular shrink-0">
                            <span>{commit.sha}</span>
                            <span>{new Date(commit.date).toLocaleDateString('ru-RU')}</span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ) : (
              <div className="border-t border-slate-100 dark:border-slate-800 pt-5 text-sm text-slate-600 dark:text-slate-400 space-y-3">
                <p>
                  Вы можете указать любой публичный репозиторий GitHub для просмотра коммитов или
                  авторизоваться через GitHub, чтобы:
                </p>
                <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    Создать репозиторий <span className="font-mono-tabular">lyceum-28-portal</span> в
                    один клик
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    Сохранить весь исходный код React, Express и данные лицея в GitHub одним коммитом
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    Отслеживать историю обновлений сайта прямо на портале
                  </li>
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
