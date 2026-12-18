/**
 * Stale-tab guard. Each build writes /version.json with its build id; an open
 * tab compares its own id against it so it never keeps running old code
 * (e.g. parsing an upload with a parser that was fixed in a later deploy).
 */

const CHECK_INTERVAL_MS = 5 * 60 * 1000;
const BANNER_ID = 'app-update-banner';

export const CURRENT_BUILD_ID: string = typeof __BUILD_ID__ !== 'undefined' ? __BUILD_ID__ : 'dev';

/** Latest deployed build id, or null when unknown (dev server, offline, bad response). */
export async function fetchLatestBuildId(fetchFn: typeof fetch = fetch): Promise<string | null> {
    try {
        const res = await fetchFn(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return null;
        const data: unknown = await res.json();
        const id = (data as { buildId?: unknown })?.buildId;
        return typeof id === 'string' && id ? id : null;
    } catch {
        return null;
    }
}

/** True only when a different build is confirmed live. Unknown → false (fail-open). */
export async function isStaleBuild(fetchFn: typeof fetch = fetch, current = CURRENT_BUILD_ID): Promise<boolean> {
    if (current === 'dev') return false;
    const latest = await fetchLatestBuildId(fetchFn);
    return latest !== null && latest !== current;
}

/**
 * Call before an action that writes data. Returns false (and reloads the page)
 * when this tab runs an outdated build.
 */
export async function ensureLatestBuild(): Promise<boolean> {
    if (!(await isStaleBuild())) return true;
    alert('Ứng dụng vừa được cập nhật. Trang sẽ tải lại — vui lòng chọn lại file và thực hiện lại.');
    window.location.reload();
    return false;
}

function showUpdateBanner(): void {
    if (document.getElementById(BANNER_ID)) return;
    const bar = document.createElement('div');
    bar.id = BANNER_ID;
    bar.setAttribute('role', 'status');
    bar.style.cssText =
        'position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:9999;' +
        'background:#0f172a;color:#fff;padding:10px 16px;border-radius:10px;' +
        'box-shadow:0 8px 24px rgba(0,0,0,.3);font:600 13px system-ui,sans-serif;display:flex;gap:12px;align-items:center';
    bar.textContent = 'Đã có phiên bản mới của ứng dụng.';
    const btn = document.createElement('button');
    btn.textContent = 'Tải lại ngay';
    btn.style.cssText = 'background:#22c55e;color:#0f172a;border:0;border-radius:6px;padding:6px 12px;font:inherit;cursor:pointer';
    btn.onclick = () => window.location.reload();
    bar.appendChild(btn);
    document.body.appendChild(bar);
}

/** Background watch: reload silently while the tab is hidden, otherwise show a banner. */
export function startVersionWatch(): void {
    if (CURRENT_BUILD_ID === 'dev') return;
    let stale = false;

    const check = async () => {
        if (!stale) stale = await isStaleBuild();
        if (!stale) return;
        if (document.hidden) window.location.reload();
        else showUpdateBanner();
    };

    setInterval(check, CHECK_INTERVAL_MS);
    document.addEventListener('visibilitychange', () => void check());
    window.addEventListener('focus', () => void check());

    // Lazy chunk from an old build was removed by a new deploy → reload once.
    window.addEventListener('vite:preloadError', event => {
        event.preventDefault();
        if (sessionStorage.getItem('chunk-reload') === CURRENT_BUILD_ID) return;
        sessionStorage.setItem('chunk-reload', CURRENT_BUILD_ID);
        window.location.reload();
    });
}
