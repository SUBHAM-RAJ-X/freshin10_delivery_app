import Constants from 'expo-constants';

const MAPPLS_CLIENT_ID =
  process.env.EXPO_PUBLIC_MAPPLS_CLIENT_ID ||
  Constants.expoConfig?.extra?.mapplsClientId ||
  '';

const MAPPLS_CLIENT_SECRET =
  process.env.EXPO_PUBLIC_MAPPLS_CLIENT_SECRET ||
  Constants.expoConfig?.extra?.mapplsClientSecret ||
  '';

const TOKEN_URL = 'https://outpost.mapmyindia.com/api/security/oauth/token';

let cachedToken = null;
let cachedTokenExpiresAtMs = 0;

export const getMapplsAccessToken = async ({ forceRefresh = false } = {}) => {
  const now = Date.now();
  if (!forceRefresh && cachedToken && cachedTokenExpiresAtMs > now + 30_000) {
    return cachedToken;
  }

  if (!MAPPLS_CLIENT_ID || !MAPPLS_CLIENT_SECRET) {
    throw new Error('Mappls auth is not configured (missing client id/secret)');
  }

  const body =
    `grant_type=client_credentials` +
    `&client_id=${encodeURIComponent(MAPPLS_CLIENT_ID)}` +
    `&client_secret=${encodeURIComponent(MAPPLS_CLIENT_SECRET)}`;

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  });

  const text = await res.text().catch(() => '');
  if (!res.ok) {
    throw new Error(`Mappls token request failed (${res.status}): ${text}`);
  }

  let json;
  try {
    json = text ? JSON.parse(text) : null;
  } catch (e) {
    throw new Error(`Mappls token response parse failed: ${e?.message || String(e)}`);
  }

  const accessToken = json?.access_token || null;
  const expiresInSec = Number(json?.expires_in);

  if (!accessToken) {
    throw new Error('Mappls token response missing access_token');
  }

  cachedToken = accessToken;
  cachedTokenExpiresAtMs =
    now + (Number.isFinite(expiresInSec) && expiresInSec > 0 ? expiresInSec * 1000 : 23 * 60 * 60 * 1000);

  return accessToken;
};

export const mapplsReverseGeocode = async ({ lat, lng }) => {
  if (lat == null || lng == null) {
    throw new Error('mapplsReverseGeocode: Missing lat/lng');
  }

  const token = await getMapplsAccessToken();

  const attempts = [
    {
      url: `https://atlas.mappls.com/api/places/geocode?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    },
    {
      url: `https://search.mappls.com/search/address/rev-geocode?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}&access_token=${encodeURIComponent(token)}`,
      headers: {
        Accept: 'application/json',
      },
    },
  ];

  let lastError = null;

  for (const attempt of attempts) {
    try {
      const res = await fetch(attempt.url, { method: 'GET', headers: attempt.headers });
      const text = await res.text().catch(() => '');
      if (!res.ok) {
        throw new Error(`Mappls reverse geocode failed (${res.status}): ${text}`);
      }

      const json = text ? JSON.parse(text) : null;

      const results =
        (Array.isArray(json) ? json : null) ||
        (Array.isArray(json?.results) ? json.results : null) ||
        (Array.isArray(json?.data) ? json.data : null) ||
        [];

      const top = results[0] || json || {};

      const eloc = top?.eLoc || top?.eloc || top?.eLocCode || top?.place?.eLoc || null;
      const houseNumber = top?.houseNumber || top?.house_number || top?.addressTokens?.houseNumber || null;
      const fullAddress =
        top?.formatted_address ||
        top?.formattedAddress ||
        top?.placeName ||
        top?.address ||
        top?.label ||
        top?.formattedAddressString ||
        null;

      return {
        eloc: eloc ? String(eloc) : null,
        houseNumber: houseNumber ? String(houseNumber) : null,
        fullAddress: fullAddress ? String(fullAddress) : null,
        raw: json,
      };
    } catch (e) {
      lastError = e;
    }
  }

  throw lastError || new Error('Mappls reverse geocode failed');
};
