// Minimaler Client für die GitHub-Contents-API: liest und schreibt JSON-Dateien im Daten-Repo.

function b64encode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function b64decode(b64) {
  const bin = atob(b64.replace(/\s/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export class GitHubStore {
  constructor({ owner, repo, branch, token }) {
    this.owner = owner; this.repo = repo; this.branch = branch || 'main'; this.token = token;
  }
  get configured() { return !!(this.owner && this.repo && this.token); }

  async req(path, opts = {}) {
    const res = await fetch(`https://api.github.com/repos/${this.owner}/${this.repo}${path}`, {
      ...opts,
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${this.token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
        ...opts.headers,
      },
    });
    if (res.status === 404) return null;
    if (!res.ok) {
      let msg = res.status + ' ' + res.statusText;
      try { const j = await res.json(); if (j.message) msg += ': ' + j.message; } catch {}
      const err = new Error(msg); err.status = res.status; throw err;
    }
    return res.status === 204 ? {} : res.json();
  }

  async testConnection() {
    const r = await this.req('');
    if (!r) throw new Error('Repo nicht gefunden oder kein Zugriff mit diesem Token.');
    if (r.permissions && !r.permissions.push) throw new Error('Token hat keine Schreibrechte auf dieses Repo.');
    return r;
  }

  async getJSON(path) {
    const f = await this.req(`/contents/${path}?ref=${encodeURIComponent(this.branch)}`);
    if (!f) return null;
    let text;
    if (f.encoding === 'base64' && f.content) text = b64decode(f.content);
    else {
      const blob = await this.req(`/git/blobs/${f.sha}`);
      text = b64decode(blob.content);
    }
    return { data: JSON.parse(text), sha: f.sha };
  }

  async putJSON(path, data, sha, message) {
    const body = {
      message,
      content: b64encode(JSON.stringify(data, null, 1) + '\n'),
      branch: this.branch,
      ...(sha ? { sha } : {}),
    };
    const r = await this.req(`/contents/${path}`, { method: 'PUT', body: JSON.stringify(body) });
    return r.content.sha;
  }

  async listDir(path) {
    const r = await this.req(`/contents/${path}?ref=${encodeURIComponent(this.branch)}`);
    return Array.isArray(r) ? r : [];
  }
}
