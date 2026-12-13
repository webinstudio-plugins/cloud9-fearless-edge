import { DEFAULT_DDRAGON_VERSION } from './champions.ts';

let cachedVersion = DEFAULT_DDRAGON_VERSION;
let resolved = false;

/**
 * Fetches the latest live Riot Data Dragon patch version asynchronously with
 * strict timeout and silent graceful fallback to the bundled verified version
 * (zero API keys required, zero console errors offline).
 */
export async function resolveLiveDataDragonVersion(): Promise<{
  version: string;
  live: boolean;
}> {
  if (resolved) {
    return { version: cachedVersion, live: true };
  }
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    const res = await fetch('https://ddragon.leagueoflegends.com/api/versions.json', {
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!res.ok) {
      return { version: cachedVersion, live: false };
    }
    const versions = (await res.json()) as unknown;
    if (Array.isArray(versions) && typeof versions[0] === 'string' && versions[0].length > 0) {
      cachedVersion = versions[0];
      resolved = true;
      return { version: cachedVersion, live: true };
    }
    return { version: cachedVersion, live: false };
  } catch {
    return { version: cachedVersion, live: false };
  }
}

export function getActiveDataDragonVersion(): string {
  return cachedVersion;
}
