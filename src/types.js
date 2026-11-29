import { isIP } from 'node:net';

export const settingTypes = ['boolean', 'port', 'http-url', 'integer', 'json', 'json-object', 'host', 'json-array', 'duration'];

const durationUnits = { ms: 1, s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };

function isDuration(value) {
  const match = /^(0|[1-9]\d*)(ms|s|m|h|d)$/.exec(value);
  return match !== null && Number.isSafeInteger(Number(match[1]) * durationUnits[match[2]]);
}

function isHost(value) {
  if (!value.includes('%') && isIP(value)) return true;
  const hostname = value.endsWith('.') ? value.slice(0, -1) : value;
  if (hostname.length > 253 || /^[\d.]+$/.test(hostname)) return false;
  return hostname.split('.').every(label => /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label));
}

export function matchesType(value, type) {
  if (type === 'host') return isHost(value);
  if (type === 'duration') return isDuration(value);
  if (type === 'json' || type === 'json-object' || type === 'json-array') {
    try {
      const parsed = JSON.parse(value);
      if (type === 'json-array') return Array.isArray(parsed);
      return type === 'json' || (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed));
    } catch {
      return false;
    }
  }
  if (type === 'integer') return /^(0|-?[1-9]\d*)$/.test(value) && Number.isSafeInteger(Number(value));
  if (type === 'boolean') return /^(true|false)$/.test(value);
  if (type === 'port') return /^[1-9]\d*$/.test(value) && Number(value) <= 65535;
  if (type === 'http-url') {
    // Reject URL-parser repairs, unresolved interpolation, and embedded credentials.
    if (!/^https?:\/\//i.test(value) || /[\s\u0000-\u001f\u007f\\]/.test(value) || value.includes('${')) return false;
    try {
      const url = new URL(value);
      const authority = value.slice(value.indexOf('://') + 3).split(/[/?#]/)[0];
      return Boolean(authority && url.hostname && !authority.includes('@'));
    } catch { return false; }
  }
  return false;
}
