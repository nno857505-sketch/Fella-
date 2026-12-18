import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import JSZip from 'jszip';
import { createServer as createViteServer } from 'vite';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSessionToken,
  getRedirectUri,
  getSessionToken,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveSessionToken,
} from './server/oauthHelpers.ts';
import {
  claimAdminPassword,
  createAdminSession,
  getAdminAuthStatus,
  isValidAdminToken,
  readPortalStore,
  revokeAdminToken,
  sanitizeHttpOrLocalUrl,
  verifyAdminPassword,
  writePortalStore,
  type AdmissionApplication,
  type BellSlot,
  type GroupScheduleItem,
  type PortalNewsOverride,
} from './server/portalStore.ts';

const GITHUB_AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token';
const GITHUB_SCOPE = 'read:user repo';
const VALID_GH_SEGMENT = /^[a-zA-Z0-9._-]{1,100}$/;

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

function getGitHubHeaders(token?: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'Lyceum-28-Portal',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

function getGitHubOAuthCredentials(): { clientId: string; clientSecret: string } {
  const clean = (val: string | undefined) =>
    (val || '').trim().replace(/^["']|["']$/g, '');
  return {
    clientId: clean(process.env['GITHUB_CLIENT_ID']),
    clientSecret: clean(process.env['GITHUB_CLIENT_SECRET']),
  };
}

app.get('/api/auth/config', (_req, res) => {
  const { clientId, clientSecret } = getGitHubOAuthCredentials();
  const oauthConfigured = Boolean(clientId && clientSecret);
  res.json({
    oauthConfigured,
    callbackUrl: getRedirectUri('/auth/callback'),
  });
});

app.get('/api/auth/url', (req, res) => {
  const { clientId, clientSecret } = getGitHubOAuthCredentials();
  if (!clientId || !clientSecret) {
    res.status(400).json({
      error:
        'Необходимо задать оба параметра (GITHUB_CLIENT_ID и GITHUB_CLIENT_SECRET) в Settings > Secrets.',
    });
    return;
  }

  const switchAccount = req.query['switch'] === '1';
  if (switchAccount) {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    deleteSessionToken(sid);
    res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  }

  const { state, nonce } = createOAuthState();
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getRedirectUri('/auth/callback'),
    response_type: 'code',
    scope: GITHUB_SCOPE,
    state,
    ...(switchAccount ? { prompt: 'select_account' } : {}),
  });
  res.json({ url: `${GITHUB_AUTHORIZE_URL}?${params.toString()}` });
});

app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (error || !code || !consumeOAuthState(state, stateNonce)) {
    res.status(400).type('html').send(renderOAuthCallbackHtml(false, error || 'Invalid OAuth state'));
    return;
  }

  const { clientId, clientSecret } = getGitHubOAuthCredentials();
  if (!clientId || !clientSecret) {
    res
      .status(400)
      .type('html')
      .send(
        renderOAuthCallbackHtml(
          false,
          'GITHUB_CLIENT_ID или GITHUB_CLIENT_SECRET не настроены в Settings > Secrets.',
        ),
      );
    return;
  }

  try {
    const tokenResp = await fetch(GITHUB_TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: getRedirectUri('/auth/callback'),
      }),
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      error?: string;
      error_description?: string;
    };

    if (!tokenResp.ok || !tokenData.access_token) {
      const friendlyError =
        tokenData.error === 'incorrect_client_credentials'
          ? 'Неверные GITHUB_CLIENT_ID или GITHUB_CLIENT_SECRET. Проверьте их в Settings > Secrets (используйте Client ID и новый Client Secret из GitHub OAuth Apps).'
          : tokenData.error_description || tokenData.error || 'Не удалось обменять код на токен GitHub.';
      res.status(400).type('html').send(renderOAuthCallbackHtml(false, friendlyError));
      return;
    }

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveSessionToken(sessionId, tokenData.access_token);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('OAuth callback error:', err);
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'Ошибка соединения с сервером авторизации GitHub.'));
  }
});

app.get('/api/auth/status', (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  res.json({ connected: Boolean(getSessionToken(sid)) });
});

app.post('/api/auth/logout', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteSessionToken(sid);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
});

app.get('/api/github/user', async (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const token = getSessionToken(sid);
  if (!token) {
    res.status(401).json({ error: 'Not authenticated with GitHub' });
    return;
  }
  try {
    const ghRes = await fetch('https://api.github.com/user', {
      headers: getGitHubHeaders(token),
    });
    if (!ghRes.ok) {
      res.status(ghRes.status).json({ error: 'Failed to load GitHub profile' });
      return;
    }
    const user = (await ghRes.json()) as {
      login: string;
      name: string | null;
      avatar_url: string;
      html_url: string;
    };
    res.json({
      login: user.login,
      name: user.name || user.login,
      avatarUrl: user.avatar_url,
      htmlUrl: user.html_url,
    });
  } catch {
    res.status(500).json({ error: 'GitHub API unavailable' });
  }
});

app.get('/api/github/repos', async (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const token = getSessionToken(sid);
  if (!token) {
    res.status(401).json({ error: 'Not authenticated with GitHub' });
    return;
  }
  try {
    const ghRes = await fetch(
      'https://api.github.com/user/repos?sort=updated&per_page=20&affiliation=owner,collaborator',
      { headers: getGitHubHeaders(token) },
    );
    if (!ghRes.ok) {
      res.status(ghRes.status).json({ error: 'Failed to list repositories' });
      return;
    }
    const repos = (await ghRes.json()) as Array<{
      id: number;
      name: string;
      full_name: string;
      owner: { login: string };
      private: boolean;
      html_url: string;
      description: string | null;
      default_branch: string;
      stargazers_count: number;
      updated_at: string;
    }>;
    res.json(
      repos.map((r) => ({
        id: r.id,
        name: r.name,
        fullName: r.full_name,
        owner: r.owner.login,
        isPrivate: r.private,
        htmlUrl: r.html_url,
        description: r.description,
        defaultBranch: r.default_branch,
        stars: r.stargazers_count,
        updatedAt: r.updated_at,
      })),
    );
  } catch {
    res.status(500).json({ error: 'GitHub API unavailable' });
  }
});

app.get('/api/github/repo-info', async (req, res) => {
  const owner = typeof req.query['owner'] === 'string' ? req.query['owner'].trim() : '';
  const repo = typeof req.query['repo'] === 'string' ? req.query['repo'].trim() : '';

  if (!VALID_GH_SEGMENT.test(owner) || !VALID_GH_SEGMENT.test(repo)) {
    res.status(400).json({ error: 'Укажите корректные имя владельца и репозитория (owner/repo).' });
    return;
  }

  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const token = getSessionToken(sid);
  const headers = getGitHubHeaders(token);

  try {
    const [repoRes, commitsRes] = await Promise.all([
      fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, {
        headers,
      }),
      fetch(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?per_page=5`,
        { headers },
      ),
    ]);

    if (!repoRes.ok) {
      res.status(repoRes.status === 404 ? 404 : 400).json({
        error:
          repoRes.status === 404
            ? 'Репозиторий не найден на GitHub или является приватным (авторизуйтесь через GitHub).'
            : 'Не удалось получить сведения из GitHub API.',
      });
      return;
    }

    const repoData = (await repoRes.json()) as {
      full_name: string;
      name: string;
      owner: { login: string; avatar_url: string };
      description: string | null;
      html_url: string;
      homepage: string | null;
      stargazers_count: number;
      forks_count: number;
      open_issues_count: number;
      default_branch: string;
      language: string | null;
      pushed_at: string;
      private: boolean;
    };

    const commitsRaw = commitsRes.ok
      ? ((await commitsRes.json()) as Array<{
          sha: string;
          html_url: string;
          commit: {
            message: string;
            author: { name: string; date: string };
          };
        }>)
      : [];

    res.json({
      fullName: repoData.full_name,
      name: repoData.name,
      owner: repoData.owner.login,
      ownerAvatar: repoData.owner.avatar_url,
      description: repoData.description,
      htmlUrl: repoData.html_url,
      homepage: repoData.homepage,
      stars: repoData.stargazers_count,
      forks: repoData.forks_count,
      openIssues: repoData.open_issues_count,
      defaultBranch: repoData.default_branch,
      language: repoData.language,
      pushedAt: repoData.pushed_at,
      isPrivate: repoData.private,
      commits: Array.isArray(commitsRaw)
        ? commitsRaw.map((c) => ({
            sha: c.sha.slice(0, 7),
            message: c.commit.message.split('\n')[0],
            author: c.commit.author.name,
            date: c.commit.author.date,
            url: c.html_url,
          }))
        : [],
    });
  } catch {
    res.status(500).json({ error: 'Ошибка соединения с GitHub API.' });
  }
});

app.post('/api/github/create-repo', async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const token = getSessionToken(sid);
  if (!token) {
    res.status(401).json({ error: 'Сначала подключите аккаунт GitHub.' });
    return;
  }

  const body = req.body as { name?: unknown; description?: unknown; isPrivate?: unknown };
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim().slice(0, 240) : '';
  const isPrivate = Boolean(body.isPrivate);

  if (!VALID_GH_SEGMENT.test(name)) {
    res.status(400).json({ error: 'Некорректное имя репозитория (латиница, цифры, дефис или точка).' });
    return;
  }

  try {
    const ghRes = await fetch('https://api.github.com/user/repos', {
      method: 'POST',
      headers: {
        ...getGitHubHeaders(token),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name,
        description: description || 'Портал Кыргызско-Российского профессионального лицея №28 (с. Беловодское)',
        private: isPrivate,
        auto_init: true,
      }),
    });

    const data = (await ghRes.json()) as {
      full_name?: string;
      name?: string;
      owner?: { login: string };
      html_url?: string;
      default_branch?: string;
      message?: string;
    };

    if (!ghRes.ok || !data.full_name) {
      res.status(ghRes.status).json({ error: data.message || 'Не удалось создать репозиторий.' });
      return;
    }

    res.json({
      fullName: data.full_name,
      name: data.name,
      owner: data.owner?.login,
      htmlUrl: data.html_url,
      defaultBranch: data.default_branch || 'main',
    });
  } catch {
    res.status(500).json({ error: 'Ошибка при создании репозитория на GitHub.' });
  }
});

async function upsertGitHubFile(
  token: string,
  owner: string,
  repo: string,
  filePath: string,
  contentText: string,
  commitMessage: string,
): Promise<{ htmlUrl: string }> {
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${filePath}`;
  let existingSha: string | undefined;

  const checkRes = await fetch(apiUrl, { headers: getGitHubHeaders(token) });
  if (checkRes.ok) {
    const existing = (await checkRes.json()) as { sha?: string };
    existingSha = existing.sha;
  }

  const putRes = await fetch(apiUrl, {
    method: 'PUT',
    headers: {
      ...getGitHubHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: commitMessage,
      content: Buffer.from(contentText, 'utf8').toString('base64'),
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });

  if (!putRes.ok) {
    const errBody = (await putRes.json()) as { message?: string };
    throw new Error(errBody.message || `Failed to update ${filePath}`);
  }
  const result = (await putRes.json()) as { content?: { html_url?: string } };
  return { htmlUrl: result.content?.html_url || `https://github.com/${owner}/${repo}` };
}

app.post('/api/github/sync', async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const token = getSessionToken(sid);
  if (!token) {
    res.status(401).json({ error: 'Сначала подключите аккаунт GitHub.' });
    return;
  }

  const body = req.body as {
    owner?: unknown;
    repo?: unknown;
    readmeContent?: unknown;
    dataJson?: unknown;
  };
  const owner = typeof body.owner === 'string' ? body.owner.trim() : '';
  const repo = typeof body.repo === 'string' ? body.repo.trim() : '';
  const readmeContent = typeof body.readmeContent === 'string' ? body.readmeContent : '';
  const dataJson = typeof body.dataJson === 'string' ? body.dataJson : '';

  if (!VALID_GH_SEGMENT.test(owner) || !VALID_GH_SEGMENT.test(repo)) {
    res.status(400).json({ error: 'Некорректный формат owner/repo.' });
    return;
  }
  if (!readmeContent || !dataJson) {
    res.status(400).json({ error: 'Отсутствуют данные портала для синхронизации.' });
    return;
  }

  try {
    const dataUpload = await upsertGitHubFile(
      token,
      owner,
      repo,
      'data/lyceum-28-portal.json',
      dataJson,
      'Обновление данных портала Лицея №28 (история, состав, карта)',
    );
    const readmeUpload = await upsertGitHubFile(
      token,
      owner,
      repo,
      'README.md',
      readmeContent,
      'Обновление README портала Лицея №28',
    );
    res.json({
      ok: true,
      dataUrl: dataUpload.htmlUrl,
      readmeUrl: readmeUpload.htmlUrl,
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Ошибка синхронизации с GitHub.',
    });
  }
});

const PROJECT_SOURCE_ALLOWLIST = [
  'package.json',
  'index.html',
  'metadata.json',
  'tsconfig.json',
  'vite.config.ts',
  '.env.example',
  'server.ts',
  'server/oauthHelpers.ts',
  'server/portalStore.ts',
  'src/main.tsx',
  'src/index.css',
  'src/App.tsx',
  'src/lib/oauthOrigin.ts',
  'src/data/lyceumData.ts',
  'src/components/LyceumHistorySection.tsx',
  'src/components/StaffDirectorySection.tsx',
  'src/components/LyceumMapSection.tsx',
  'src/components/ScheduleAndAdmissionsSection.tsx',
  'src/components/AdminCabinetModal.tsx',
  'src/components/GitHubIntegrationSection.tsx',
];

app.post('/api/github/save-project', async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const token = getSessionToken(sid);
  if (!token) {
    res.status(401).json({ error: 'Сначала подключите аккаунт GitHub.' });
    return;
  }

  const body = req.body as { owner?: unknown; repo?: unknown; commitMessage?: unknown };
  const owner = typeof body.owner === 'string' ? body.owner.trim() : '';
  const repo = typeof body.repo === 'string' ? body.repo.trim() : '';
  const commitMessage =
    typeof body.commitMessage === 'string' && body.commitMessage.trim()
      ? body.commitMessage.trim().slice(0, 140)
      : 'Сохранение кода портала Лицея №28';

  if (!VALID_GH_SEGMENT.test(owner) || !VALID_GH_SEGMENT.test(repo)) {
    res.status(400).json({ error: 'Некорректный формат owner/repo.' });
    return;
  }

  const headers = {
    ...getGitHubHeaders(token),
    'Content-Type': 'application/json',
  };
  const projectRoot = path.resolve(process.cwd());

  try {
    const repoRes = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      { headers: getGitHubHeaders(token) },
    );
    if (!repoRes.ok) {
      res.status(repoRes.status).json({ error: 'Репозиторий не найден или нет прав доступа.' });
      return;
    }
    const repoMeta = (await repoRes.json()) as { default_branch?: string };
    const branch = repoMeta.default_branch || 'main';

    let refRes = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/ref/heads/${encodeURIComponent(branch)}`,
      { headers: getGitHubHeaders(token) },
    );

    if (refRes.status === 404 || refRes.status === 409) {
      await upsertGitHubFile(
        token,
        owner,
        repo,
        'README.md',
        '# Портал Лицея №28\n\nИнициализация репозитория.\n',
        'Initial commit',
      );
      refRes = await fetch(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/ref/heads/${encodeURIComponent(branch)}`,
        { headers: getGitHubHeaders(token) },
      );
    }

    if (!refRes.ok) {
      res.status(400).json({ error: 'Не удалось получить ветку репозитория на GitHub.' });
      return;
    }

    const refData = (await refRes.json()) as { object: { sha: string } };
    const parentCommitSha = refData.object.sha;

    const commitRes = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/commits/${parentCommitSha}`,
      { headers: getGitHubHeaders(token) },
    );
    const parentCommit = (await commitRes.json()) as { tree: { sha: string } };

    const treeItems: Array<{ path: string; mode: string; type: string; sha: string }> = [];

    for (const relPath of PROJECT_SOURCE_ALLOWLIST) {
      const resolved = path.resolve(projectRoot, relPath);
      if (!resolved.startsWith(projectRoot + path.sep)) continue;

      let fileContent: string;
      try {
        fileContent = await fs.readFile(resolved, 'utf8');
      } catch {
        continue;
      }

      const blobRes = await fetch(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/blobs`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            content: fileContent,
            encoding: 'utf-8',
          }),
        },
      );
      if (!blobRes.ok) continue;
      const blobData = (await blobRes.json()) as { sha: string };
      treeItems.push({
        path: relPath,
        mode: '100644',
        type: 'blob',
        sha: blobData.sha,
      });
    }

    const treeRes = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          base_tree: parentCommit.tree.sha,
          tree: treeItems,
        }),
      },
    );
    if (!treeRes.ok) {
      res.status(400).json({ error: 'Не удалось сформировать дерево файлов для коммита.' });
      return;
    }
    const newTree = (await treeRes.json()) as { sha: string };

    const newCommitRes = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/commits`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: commitMessage,
          tree: newTree.sha,
          parents: [parentCommitSha],
        }),
      },
    );
    if (!newCommitRes.ok) {
      res.status(400).json({ error: 'Не удалось создать коммит в GitHub.' });
      return;
    }
    const newCommit = (await newCommitRes.json()) as { sha: string; html_url?: string };

    const updateRefRes = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/refs/heads/${encodeURIComponent(branch)}`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ sha: newCommit.sha }),
      },
    );
    if (!updateRefRes.ok) {
      res.status(400).json({ error: 'Не удалось обновить ветку на GitHub.' });
      return;
    }

    res.json({
      ok: true,
      filesCount: treeItems.length,
      commitSha: newCommit.sha.slice(0, 7),
      commitUrl: `https://github.com/${owner}/${repo}/commit/${newCommit.sha}`,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Ошибка при сохранении кода в GitHub.',
    });
  }
});

// Download full source code archive as ZIP (easy upload to GitHub without OAuth setup)
app.get('/api/github/download-zip', async (_req, res) => {
  const projectRoot = path.resolve(process.cwd());
  const zip = new JSZip();

  try {
    for (const relPath of PROJECT_SOURCE_ALLOWLIST) {
      const resolved = path.resolve(projectRoot, relPath);
      if (!resolved.startsWith(projectRoot + path.sep)) continue;
      try {
        const content = await fs.readFile(resolved, 'utf8');
        zip.file(relPath, content);
      } catch {
        // skip missing optional file
      }
    }

    zip.file(
      'README.md',
      `# Кыргызско-Российский профессиональный лицей №28 — Официальный портал\n\nЗагрузите эти файлы в ваш репозиторий GitHub (через git push или кнопку Add file -> Upload files).\n\n## Запуск локально\n\`\`\`bash\nnpm install\nnpm run dev\n\`\`\`\n`,
    );

    const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="lyceum-28-portal.zip"');
    res.send(buffer);
  } catch {
    res.status(500).json({ error: 'Не удалось сформировать ZIP-архив проекта.' });
  }
});

// Public portal overrides (news, schedule, staff overrides, default GitHub repo)
app.get('/api/portal/state', async (_req, res) => {
  const store = await readPortalStore();
  res.json({
    defaultGithubRepo: store.defaultGithubRepo,
    news: store.news,
    staffOverrides: store.staffOverrides,
    bellSchedule: store.bellSchedule,
    groupSchedules: store.groupSchedules,
  });
});

// Public admissions application submission
app.post('/api/portal/admissions', async (req, res) => {
  const body = req.body as {
    fullName?: unknown;
    phone?: unknown;
    programTitle?: unknown;
    educationBase?: unknown;
    comment?: unknown;
  };
  const fullName = typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 120) : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : '';
  const programTitle =
    typeof body.programTitle === 'string' ? body.programTitle.trim().slice(0, 140) : '';
  const educationBase =
    body.educationBase === 'После 11 класса' ? 'После 11 класса' : 'После 9 класса';
  const comment = typeof body.comment === 'string' ? body.comment.trim().slice(0, 500) : '';

  if (fullName.length < 3 || phone.length < 6 || !programTitle) {
    res.status(400).json({
      error: 'Укажите ФИО (не короче 3 символов), контактный телефон и направление обучения.',
    });
    return;
  }

  const application: AdmissionApplication = {
    id: crypto.randomUUID(),
    fullName,
    phone,
    programTitle,
    educationBase,
    comment,
    status: 'Новая',
    createdAt: new Date().toISOString(),
  };

  const store = await readPortalStore();
  store.admissions.unshift(application);
  if (store.admissions.length > 500) {
    store.admissions = store.admissions.slice(0, 500);
  }
  await writePortalStore(store);

  res.status(201).json({ ok: true, id: application.id });
});

// Admin Auth endpoints (Bearer token in JS memory + scrypt hashed password)
app.get('/api/portal/admin/status', async (req, res) => {
  const authStatus = await getAdminAuthStatus();
  const authenticated = isValidAdminToken(req.headers.authorization);
  res.json({ ...authStatus, authenticated });
});

app.post('/api/portal/admin/claim', async (req, res) => {
  const body = req.body as { password?: unknown };
  const password = typeof body.password === 'string' ? body.password.trim() : '';
  if (password.length < 6 || password.length > 128) {
    res.status(400).json({ error: 'Пароль администратора должен содержать от 6 до 128 символов.' });
    return;
  }
  const claimed = await claimAdminPassword(password);
  if (!claimed) {
    res.status(409).json({ error: 'Пароль администратора уже настроен. Выполните вход.' });
    return;
  }
  const token = createAdminSession();
  res.json({ ok: true, token });
});

app.post('/api/portal/admin/login', async (req, res) => {
  const body = req.body as { password?: unknown };
  const password = typeof body.password === 'string' ? body.password.trim() : '';
  if (!password) {
    res.status(400).json({ error: 'Введите пароль администратора.' });
    return;
  }
  const valid = await verifyAdminPassword(password);
  if (!valid) {
    res.status(401).json({ error: 'Неверный пароль администратора.' });
    return;
  }
  const token = createAdminSession();
  res.json({ ok: true, token });
});

app.post('/api/portal/admin/logout', (req, res) => {
  revokeAdminToken(req.headers.authorization);
  res.json({ ok: true });
});

function requireAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
): void {
  if (!isValidAdminToken(req.headers.authorization)) {
    res.status(401).json({ error: 'Требуется вход в кабинет администратора.' });
    return;
  }
  next();
}

app.get('/api/portal/admin/admissions', requireAdmin, async (_req, res) => {
  const store = await readPortalStore();
  res.json(store.admissions);
});

app.patch('/api/portal/admin/admissions/:id', requireAdmin, async (req, res) => {
  const id = req.params['id'];
  const body = req.body as { status?: unknown };
  const allowedStatuses = ['Новая', 'Приглашён', 'Зачислен', 'Архив'] as const;
  const nextStatus = allowedStatuses.find((s) => s === body.status);
  if (!nextStatus) {
    res.status(400).json({ error: 'Некорректный статус заявки.' });
    return;
  }
  const store = await readPortalStore();
  const target = store.admissions.find((a) => a.id === id);
  if (!target) {
    res.status(404).json({ error: 'Заявка не найдена.' });
    return;
  }
  target.status = nextStatus;
  await writePortalStore(store);
  res.json({ ok: true, item: target });
});

app.put('/api/portal/admin/news', requireAdmin, async (req, res) => {
  const body = req.body as { items?: unknown };
  if (!Array.isArray(body.items)) {
    res.status(400).json({ error: 'Ожидается список новостей.' });
    return;
  }
  const sanitized: PortalNewsOverride[] = body.items
    .slice(0, 30)
    .map((item) => {
      const obj = item as Record<string, unknown>;
      return {
        id: typeof obj['id'] === 'string' && obj['id'] ? obj['id'].slice(0, 64) : crypto.randomUUID(),
        category: typeof obj['category'] === 'string' ? obj['category'].trim().slice(0, 40) : 'Новости',
        dateLabel: typeof obj['dateLabel'] === 'string' ? obj['dateLabel'].trim().slice(0, 40) : 'Сегодня',
        title: typeof obj['title'] === 'string' ? obj['title'].trim().slice(0, 140) : '',
        body: typeof obj['body'] === 'string' ? obj['body'].trim().slice(0, 1000) : '',
      };
    })
    .filter((n) => n.title.length > 0 && n.body.length > 0);

  const store = await readPortalStore();
  store.news = sanitized;
  await writePortalStore(store);
  res.json({ ok: true, news: sanitized });
});

app.put('/api/portal/admin/staff', requireAdmin, async (req, res) => {
  const body = req.body as {
    staffId?: unknown;
    shortBio?: unknown;
    fullBiography?: unknown;
    featuredCaption?: unknown;
    photoUrl?: unknown;
  };
  const staffId = typeof body.staffId === 'string' ? body.staffId.trim().slice(0, 80) : '';
  if (!staffId) {
    res.status(400).json({ error: 'Укажите идентификатор сотрудника.' });
    return;
  }

  const shortBio = typeof body.shortBio === 'string' ? body.shortBio.trim().slice(0, 400) : undefined;
  const featuredCaption =
    typeof body.featuredCaption === 'string' ? body.featuredCaption.trim().slice(0, 140) : undefined;
  const photoUrl = sanitizeHttpOrLocalUrl(body.photoUrl);
  const fullBiography = Array.isArray(body.fullBiography)
    ? body.fullBiography
        .map((p) => (typeof p === 'string' ? p.trim().slice(0, 1000) : ''))
        .filter((p) => p.length > 0)
        .slice(0, 8)
    : undefined;

  const store = await readPortalStore();
  store.staffOverrides[staffId] = {
    ...(shortBio ? { shortBio } : {}),
    ...(fullBiography && fullBiography.length > 0 ? { fullBiography } : {}),
    ...(featuredCaption !== undefined ? { featuredCaption } : {}),
    photoUrl,
  };
  await writePortalStore(store);
  res.json({ ok: true, staffOverrides: store.staffOverrides });
});

app.put('/api/portal/admin/schedule', requireAdmin, async (req, res) => {
  const body = req.body as { bellSchedule?: unknown; groupSchedules?: unknown };
  const store = await readPortalStore();

  if (Array.isArray(body.bellSchedule)) {
    store.bellSchedule = body.bellSchedule.slice(0, 12).map((b) => {
      const obj = b as Record<string, unknown>;
      return {
        pair: typeof obj['pair'] === 'string' ? obj['pair'].trim().slice(0, 40) : '',
        time: typeof obj['time'] === 'string' ? obj['time'].trim().slice(0, 40) : '',
        breakNote: typeof obj['breakNote'] === 'string' ? obj['breakNote'].trim().slice(0, 60) : '',
      } satisfies BellSlot;
    });
  }

  if (Array.isArray(body.groupSchedules)) {
    store.groupSchedules = body.groupSchedules.slice(0, 24).map((g) => {
      const obj = g as Record<string, unknown>;
      return {
        id: typeof obj['id'] === 'string' && obj['id'] ? obj['id'].slice(0, 64) : crypto.randomUUID(),
        groupName: typeof obj['groupName'] === 'string' ? obj['groupName'].trim().slice(0, 40) : '',
        specialty: typeof obj['specialty'] === 'string' ? obj['specialty'].trim().slice(0, 120) : '',
        curator: typeof obj['curator'] === 'string' ? obj['curator'].trim().slice(0, 100) : '',
        room: typeof obj['room'] === 'string' ? obj['room'].trim().slice(0, 40) : '',
        mondayToFriday:
          typeof obj['mondayToFriday'] === 'string' ? obj['mondayToFriday'].trim().slice(0, 140) : '',
      } satisfies GroupScheduleItem;
    });
  }

  await writePortalStore(store);
  res.json({
    ok: true,
    bellSchedule: store.bellSchedule,
    groupSchedules: store.groupSchedules,
  });
});

app.put('/api/portal/admin/github-default', requireAdmin, async (req, res) => {
  const body = req.body as { repo?: unknown };
  const raw = typeof body.repo === 'string' ? body.repo.trim() : '';
  if (!raw) {
    const store = await readPortalStore();
    store.defaultGithubRepo = '';
    await writePortalStore(store);
    res.json({ ok: true, defaultGithubRepo: '' });
    return;
  }

  const cleaned = raw
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  const parts = cleaned.split('/');
  if (
    parts.length !== 2 ||
    !VALID_GH_SEGMENT.test(parts[0]) ||
    !VALID_GH_SEGMENT.test(parts[1])
  ) {
    res.status(400).json({ error: 'Укажите репозиторий в формате владелец/репозиторий.' });
    return;
  }

  const normalized = `${parts[0]}/${parts[1]}`;
  const store = await readPortalStore();
  store.defaultGithubRepo = normalized;
  await writePortalStore(store);
  res.json({ ok: true, defaultGithubRepo: normalized });
});

async function startServer() {
  const port = 3000;
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
