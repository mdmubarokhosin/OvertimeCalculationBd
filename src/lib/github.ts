/**
 * GitHub-backed image hosting.
 *
 * Images (site logo, profile photos) are uploaded through the GitHub
 * Contents API into a GitHub repository, and served to the app through the
 * jsDelivr CDN (`https://cdn.jsdelivr.net/gh/{owner}/{repo}@{branch}/{path}`).
 *
 * All GitHub credentials (PAT, owner, repo, branch, upload path) are stored
 * in the Firebase Realtime Database `config` node and can be updated any
 * time from the Admin Panel → Settings → GitHub.
 *
 * Filenames are always unique (timestamp + random suffix) so every upload
 * gets a fresh URL — this also sidesteps jsDelivr's aggressive CDN caching
 * of unchanged paths.
 */

import type { GithubConfig } from './config-types';

const API_VERSION = '2022-11-28';

function assertConfig(cfg: GithubConfig): void {
  if (!cfg.githubToken) throw new Error('GitHub token is not configured');
  if (!cfg.githubOwner || !cfg.githubRepo) throw new Error('GitHub owner/repo is not configured');
}

/** Normalize the configured upload directory (strip leading/trailing slashes). */
export function normalizePath(p?: string): string {
  return (p || 'uploads').replace(/^\/+|\/+$/g, '');
}

/** Build the public jsDelivr CDN URL for a file in the configured repo. */
export function buildJsDelivrUrl(cfg: GithubConfig, filename: string): string {
  const branch = cfg.githubBranch || 'main';
  const dir = normalizePath(cfg.githubPath);
  return `https://cdn.jsdelivr.net/gh/${cfg.githubOwner}/${cfg.githubRepo}@${branch}/${dir}/${filename}`;
}

/** Generate a unique, CDN-cache-safe filename for an upload. */
export function uniqueFileName(prefix: string, extension = 'jpg'): string {
  const rand = Math.random().toString(36).substring(2, 8);
  return `${prefix}-${Date.now()}-${rand}.${extension}`;
}

function fileToBase64(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      // Strip the data-URL prefix: the API wants raw base64 content.
      resolve(result.includes(',') ? result.split(',')[1] : result);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export interface GithubUploadResult {
  /** jsDelivr CDN URL — what the app stores and displays. */
  url: string;
  /** Raw github.com URL returned by the API. */
  downloadUrl: string;
  /** Path of the file inside the repo (used for deletes). */
  filePath: string;
  commitSha: string;
}

/** Upload an image file to the configured GitHub repo via the Contents API. */
export async function uploadToGithub(
  file: File | Blob,
  filename: string,
  cfg: GithubConfig
): Promise<GithubUploadResult> {
  assertConfig(cfg);
  const dir = normalizePath(cfg.githubPath);
  const filePath = `${dir}/${filename}`;
  const branch = cfg.githubBranch || 'main';
  const content = await fileToBase64(file);

  const res = await fetch(
    `https://api.github.com/repos/${cfg.githubOwner}/${cfg.githubRepo}/contents/${filePath}`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${cfg.githubToken}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': API_VERSION,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: `upload: ${filename} (via Overtime Tracker BD admin)`,
        content,
        branch,
      }),
    }
  );

  if (!res.ok) {
    let detail = String(res.status);
    try {
      const j = await res.json();
      if (j && j.message) detail = j.message;
    } catch {
      /* keep status code */
    }
    throw new Error(`GitHub upload failed: ${detail}`);
  }

  const json = await res.json();
  return {
    url: buildJsDelivrUrl(cfg, filename),
    downloadUrl: json?.content?.download_url || '',
    filePath,
    commitSha: json?.commit?.sha || '',
  };
}

/** Delete a previously uploaded file from the repo (Contents API). */
export async function deleteFromGithub(filePath: string, cfg: GithubConfig): Promise<void> {
  assertConfig(cfg);
  const branch = cfg.githubBranch || 'main';
  // 1. Fetch the file to get its blob sha (required by the delete endpoint).
  const getRes = await fetch(
    `https://api.github.com/repos/${cfg.githubOwner}/${cfg.githubRepo}/contents/${filePath}?ref=${branch}`,
    {
      headers: {
        Authorization: `Bearer ${cfg.githubToken}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': API_VERSION,
      },
    }
  );
  if (!getRes.ok) throw new Error(`GitHub lookup failed: ${getRes.status}`);
  const json = await getRes.json();
  if (!json?.sha) throw new Error('File sha not found');

  const delRes = await fetch(
    `https://api.github.com/repos/${cfg.githubOwner}/${cfg.githubRepo}/contents/${filePath}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${cfg.githubToken}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': API_VERSION,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: `delete: ${filePath} (via Overtime Tracker BD admin)`,
        sha: json.sha,
        branch,
      }),
    }
  );
  if (!delRes.ok) throw new Error(`GitHub delete failed: ${delRes.status}`);
}

/** Verify the token + repo are valid and the token has push access. */
export async function testGithubConnection(cfg: GithubConfig): Promise<{ ok: boolean; message: string }> {
  assertConfig(cfg);
  try {
    const res = await fetch(
      `https://api.github.com/repos/${cfg.githubOwner}/${cfg.githubRepo}`,
      {
        headers: {
          Authorization: `Bearer ${cfg.githubToken}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': API_VERSION,
        },
      }
    );
    if (res.status === 401) return { ok: false, message: 'Invalid token (401)' };
    if (res.status === 404) return { ok: false, message: 'Repository not found (404)' };
    if (!res.ok) return { ok: false, message: `Request failed (${res.status})` };
    const repo = await res.json();
    if (!repo?.permissions?.push) {
      return { ok: false, message: 'Token does not have push access to this repo' };
    }
    return { ok: true, message: `Connected: ${repo.full_name} (${repo.private ? 'private' : 'public'})` };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'Network error' };
  }
}
