const TOKEN_URL = 'https://outpost.mapmyindia.com/api/security/oauth/token';
const GEOCODE_URL = 'https://atlas.mappls.com/api/places/geocode';

const CLIENT_ID = process.env.EXPO_PUBLIC_MAPPLS_CLIENT_ID || '';
const CLIENT_SECRET = process.env.EXPO_PUBLIC_MAPPLS_CLIENT_SECRET || '';

export const debugMapplsToken = async () => {
  console.log('\n--- [STEP 1] STARTING TOKEN GENERATION ---');

  if (!CLIENT_ID || !CLIENT_SECRET) {
    console.error('❌ MISSING CLIENT_ID/CLIENT_SECRET (check EXPO_PUBLIC_MAPPLS_CLIENT_ID/SECRET)');
    return null;
  }

  try {
    const params = new URLSearchParams();
    params.append('grant_type', 'client_credentials');
    params.append('client_id', CLIENT_ID);
    params.append('client_secret', CLIENT_SECRET);

    console.log('🛠️ Token URL:', TOKEN_URL);
    console.log('🛠️ Token Body:', params.toString());

    const response = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: params.toString(),
    });

    const text = await response.text().catch(() => '');
    console.log('🧾 Token HTTP Status:', response.status);
    console.log('🧾 Token Raw Response:', text);

    if (!response.ok) {
      console.error('❌ TOKEN GENERATION FAILED: non-2xx response');
      return null;
    }

    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (e) {
      console.error('❌ TOKEN RESPONSE JSON PARSE FAILED:', e?.message || String(e));
      return null;
    }

    if (data && data.access_token) {
      console.log('✅ TOKEN RECEIVED');
      console.log('🧾 expires_in:', data.expires_in);
      return data.access_token;
    }

    console.error('❌ NO TOKEN IN DATA');
    console.log('🧾 Token JSON:', data);
    return null;
  } catch (error) {
    console.error('❌ TOKEN GENERATION FAILED:', error?.message || String(error));
    return null;
  }
};

export const debugExactGeotag = async (lat, lng) => {
  console.log('\n--- [STEP 2] STARTING GEOCODE REQUEST ---');
  console.log('🧭 lat/lng:', lat, lng);

  const token = await debugMapplsToken();
  if (!token) return null;

  const authHeader = `Bearer ${token}`;
  console.log('🛠️ Auth Header:', authHeader);

  try {
    const url = new URL(GEOCODE_URL);
    url.searchParams.set('address', `${lat},${lng}`);
    url.searchParams.set('item_count', '1');

    console.log('🛠️ Geocode URL:', url.toString());

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        Authorization: authHeader,
        Accept: 'application/json',
      },
    });

    const text = await response.text().catch(() => '');
    console.log('🧾 Geocode HTTP Status:', response.status);
    console.log('🧾 Geocode Raw Response:', text);

    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (e) {
      console.error('❌ GEOCODE JSON PARSE FAILED:', e?.message || String(e));
      return null;
    }

    if (!response.ok) {
      console.error('❌ GEOCODE FAILED: non-2xx response');
      return null;
    }

    console.log('✅ GEOCODE SUCCESS (parsed JSON):', data);

    const top = data?.copResults?.[0] || data?.results?.[0] || data?.data?.[0] || null;
    console.log('📍 TOP RESULT:', top);
    return top;
  } catch (error) {
    console.error('❌ GEOCODE FAILED:', error?.message || String(error));
    return null;
  }
};
