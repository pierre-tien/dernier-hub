import { supabase } from '@/lib/supabase';

export type OtpChannel = 'email' | 'whatsapp';

export interface SendOtpResult {
  ok: boolean;
  expiresInSeconds?: number;
  deliveryMode?: 'live' | 'demo';
  demoCode?: string;
  error?: string;
}

export function normalizePhoneTarget(raw: string): string {
  let clean = raw.replace(/[\s()-]/g, '').trim();
  if (clean.startsWith('00')) {
    clean = `+${clean.slice(2)}`;
  }
  return clean;
}

async function getBearerToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function sendChannelOtp(
  channel: OtpChannel,
  target: string,
): Promise<SendOtpResult> {
  try {
    const token = await getBearerToken();
    if (!token) {
      return { ok: false, error: 'Session expirée. Reconnectez-vous.' };
    }
    const cleanTarget =
      channel === 'whatsapp' ? normalizePhoneTarget(target) : target.trim().toLowerCase();

    const response = await fetch('/api/otp/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ channel, target: cleanTarget }),
    });
    const body = (await response.json().catch(() => ({}))) as {
      success?: boolean;
      expiresInSeconds?: number;
      deliveryMode?: 'live' | 'demo';
      demoCode?: string;
      error?: string;
    };

    if (response.ok && body.success) {
      return {
        ok: true,
        expiresInSeconds: body.expiresInSeconds ?? 600,
        deliveryMode: body.deliveryMode ?? 'live',
        demoCode: body.demoCode,
      };
    }

    return {
      ok: false,
      error:
        body.error ||
        (channel === 'whatsapp'
          ? "Impossible d'envoyer le code WhatsApp pour le moment. Vérifiez le numéro et réessayez."
          : "Impossible d'envoyer le code e-mail pour le moment. Réessayez dans un instant."),
    };
  } catch {
    return {
      ok: false,
      error: 'Connexion impossible. Vérifiez votre réseau et réessayez.',
    };
  }
}

export async function verifyChannelOtp(
  channel: OtpChannel,
  target: string,
  code: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const token = await getBearerToken();
    if (!token) {
      return { ok: false, error: 'Session expirée. Reconnectez-vous.' };
    }
    const cleanTarget =
      channel === 'whatsapp' ? normalizePhoneTarget(target) : target.trim().toLowerCase();

    const response = await fetch('/api/otp/verify', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ channel, target: cleanTarget, code: code.trim() }),
    });
    const body = (await response.json().catch(() => ({}))) as {
      success?: boolean;
      error?: string;
    };

    if (!response.ok) {
      return {
        ok: false,
        error: body.error || 'Vérification impossible pour le moment. Réessayez.',
      };
    }
    if (!body.success) {
      return { ok: false, error: 'Code invalide ou expiré. Vérifiez et réessayez.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Erreur réseau lors de la vérification.' };
  }
}

export async function isChannelVerified(
  channel: OtpChannel,
  target: string,
): Promise<boolean> {
  const cleanTarget =
    channel === 'whatsapp' ? normalizePhoneTarget(target) : target.trim().toLowerCase();
  if (!cleanTarget) return false;
  const { data, error } = await supabase
    .from('channel_verifications')
    .select('id')
    .eq('channel', channel)
    .ilike('target', cleanTarget)
    .limit(1);
  if (error || !data) return false;
  return data.length > 0;
}

export async function saveChannelConsent(
  channel: OtpChannel,
  consent: boolean,
): Promise<void> {
  const { error } = await supabase.rpc('set_channel_consent', {
    p_channel: channel,
    p_consent: consent,
  });
  if (error) throw new Error('consent_failed');
}
