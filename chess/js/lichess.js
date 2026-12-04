/* Lichess bağlantısı: OAuth PKCE + kişisel token. Token yalnızca localStorage'da. */
const TOKEN_KEY = 'hamle.lichess.token';
const PKCE_KEY = 'hamle.pkce';

export const redirectUri = () => location.origin + location.pathname;
export const savedToken = () => { try { return localStorage.getItem(TOKEN_KEY); } catch (e) { return null; } };
export const saveToken = t => { try { localStorage.setItem(TOKEN_KEY, t); } catch (e) {} };
export const clearToken = () => { try { localStorage.removeItem(TOKEN_KEY); } catch (e) {} };

export async function fetchProfile(token) {
  const r = await fetch('https://lichess.org/api/account', { headers: { Authorization: 'Bearer ' + token } });
  if (!r.ok) throw new Error(r.status === 401 ? 'Token geçersiz veya süresi dolmuş.' : 'Lichess yanıt vermedi (' + r.status + ').');
  return r.json();
}

function b64url(buf) {
  return btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function beginOAuth() {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  const state = b64url(crypto.getRandomValues(new Uint8Array(12)));
  sessionStorage.setItem(PKCE_KEY, JSON.stringify({ verifier, state }));
  const q = new URLSearchParams({
    response_type: 'code',
    client_id: location.hostname || 'hamle-chess',
    redirect_uri: redirectUri(),
    code_challenge_method: 'S256',
    code_challenge: challenge,
    state
  });
  location.href = 'https://lichess.org/oauth?' + q.toString();
}

/* Dönüşte ?code=... varsa token'a çevirir; yoksa null döner. */
export async function completeOAuth() {
  const q = new URLSearchParams(location.search);
  const code = q.get('code');
  if (!code) return null;
  const clean = () => history.replaceState(null, '', redirectUri());
  try {
    const saved = JSON.parse(sessionStorage.getItem(PKCE_KEY) || 'null');
    sessionStorage.removeItem(PKCE_KEY);
    if (!saved || q.get('state') !== saved.state) throw new Error('OAuth state doğrulanamadı.');
    const r = await fetch('https://lichess.org/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        code_verifier: saved.verifier,
        redirect_uri: redirectUri(),
        client_id: location.hostname || 'hamle-chess'
      })
    });
    if (!r.ok) throw new Error('Token alınamadı (' + r.status + ').');
    const j = await r.json();
    return j.access_token || null;
  } finally { clean(); }
}