import { supabase } from '@/lib/supabase';

export type OtpChannel = 'email' | 'whatsapp';

export interface SendOtpResult {
  ok: boolean;
  providerReady: boolean;
  error?: string;
}

async function getAuthHeaders() {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token ?? '';
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    Apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string,
  };
}

export async function sendChannelOtp(
  channel: OtpChannel,
  target: string
): Promise<SendOtpResult> {
  try {
    const headers = await getAuthHeaders();
    if (!headers.Authorization.includes('eyJ')) {
      return { ok: false, providerReady: false, error: 'Session expirée. Reconnectez-vous.' };
    }
    const url = `${import.meta.env.VITE_SUPABASE_URL as string}/functions/v1/send-channel-otp`;
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ channel, target: target.trim() }),
    });
    const body = await response.json().catch(() => ({}));
    if (response.ok && body.success) {
      return { ok: true, providerReady: true };
    }
    if (response.status === 503) {
      return {
        ok: false,
        providerReady: false,
        error:
          channel === 'whatsapp'
            ? "L'envoi WhatsApp n'est pas encore connecté : le code sera transmis dès l'activation du canal."
            : "L'envoi d'e-mail n'est pas encore configuré pour le moment.",
      };
    }
    return {
      ok: false,
      providerReady: false,
      error: "Impossible d'envoyer le code pour le moment. Réessayez dans un instant.",
    };
  } catch {
    return {
      ok: false,
      providerReady: false,
      error: 'Connexion impossible. Vérifiez votre réseau et réessayez.',
    };
  }
}

export async function verifyChannelOtp(
  channel: OtpChannel,
  target: string,
  code: string
): Promise<{ ok: boolean; error?: string }> {
  const { data, error } = await supabase.rpc('claim_channel_verification', {
    p_code: code.trim(),
    p_channel: channel,
    p_target: target.trim(),
  });
  if (error) {
    return { ok: false, error: 'Vérification impossible pour le moment. Réessayez.' };
  }
  if (!data) {
    return { ok: false, error: 'Code invalide ou expiré. Vérifiez et réessayez.' };
  }
  return { ok: true };
}

export async function isChannelVerified(
  channel: OtpChannel,
  target: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from('channel_verifications')
    .select('id')
    .eq('channel', channel)
    .ilike('target', target.trim())
    .limit(1);
  if (error || !data) return false;
  return data.length > 0;
}

export async function saveChannelConsent(
  channel: OtpChannel,
  consent: boolean
): Promise<void> {
  const { error } = await supabase.rpc('set_channel_consent', {
    p_channel: channel,
    p_consent: consent,
  });
  if (error) throw new Error('consent_failed');
}
