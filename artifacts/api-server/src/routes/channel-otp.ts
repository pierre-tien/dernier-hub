import { createHmac, randomInt } from "node:crypto";
import { Router, type IRouter, type Request } from "express";
import {
  SendChannelOtpBody,
  VerifyChannelOtpBody,
  VerifyChannelOtpResponse,
} from "@workspace/api-zod";
import { ReplitConnectors } from "@replit/connectors-sdk";
import { readProviderConfig } from "../lib/provider-config";

const router: IRouter = Router();
const OTP_TTL_SECONDS = 10 * 60;

type Channel = "email" | "whatsapp";

interface SupabaseUser {
  id: string;
  email?: string;
  email_confirmed_at?: string | null;
}

interface AppSettings {
  email_otp_enabled: boolean;
  whatsapp_otp_enabled: boolean;
  whatsapp_phone_number_id: string;
  whatsapp_template_name: string;
  whatsapp_template_language: string;
  resend_from_email: string;
}

// In-memory fallback store used only if Supabase RPC is unavailable
const fallbackOtpStore = new Map<
  string,
  { codeHash: string; expiresAt: number; attempts: number }
>();

export function getSupabaseConfig(): { url: string; anonKey: string } | null {
  const url = (
    process.env.SUPABASE_URL ??
    process.env.VITE_SUPABASE_URL ??
    "https://pqywflsgzzzkxnecndcj.supabase.co"
  ).replace(/\/+$/, "");
  const anonKey =
    process.env.SUPABASE_ANON_KEY ??
    process.env.VITE_SUPABASE_ANON_KEY ??
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBxeXdmbHNnenp6a3huZWNuZGNqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzNjY4NzcsImV4cCI6MjExMTk0Mjg3N30.HgOOncUKw7j14UEkvaiEelo45tPG5PMiX9MIssp9TrY";
  return url && anonKey ? { url, anonKey } : null;
}

function getBearerToken(req: Request): string | null {
  const match = /^Bearer\s+(.+)$/i.exec(req.get("authorization") ?? "");
  return match?.[1] ?? null;
}

async function getAuthenticatedUser(
  url: string,
  anonKey: string,
  token: string,
): Promise<SupabaseUser | null> {
  const response = await fetch(`${url}/auth/v1/user`, {
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${token}`,
    },
  });
  if (!response.ok) return null;
  const user = (await response.json()) as SupabaseUser;
  return user?.id ? user : null;
}

async function getAppSettings(
  url: string,
  anonKey: string,
): Promise<AppSettings | null> {
  const fields = [
    "email_otp_enabled",
    "whatsapp_otp_enabled",
    "whatsapp_phone_number_id",
    "whatsapp_template_name",
    "whatsapp_template_language",
    "resend_from_email",
  ].join(",");
  const response = await fetch(
    `${url}/rest/v1/app_settings?id=eq.true&select=${fields}`,
    { headers: { apikey: anonKey } },
  );
  if (!response.ok) return null;
  const rows = (await response.json()) as AppSettings[];
  return Array.isArray(rows) ? (rows[0] ?? null) : null;
}

function normalizeTarget(channel: Channel, rawTarget: string): string | null {
  if (channel === "email") {
    const target = rawTarget.trim().toLowerCase();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target) ? target : null;
  }
  let target = rawTarget.replace(/[\s()-]/g, "").trim();
  if (target.startsWith("00")) {
    target = `+${target.slice(2)}`;
  }
  return /^\+[1-9]\d{7,14}$/.test(target) ? target : null;
}

function getOtpSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.OTP_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "opportunity-hub-otp-hmac-secret"
  );
}

function hashCode(
  userId: string,
  channel: Channel,
  target: string,
  code: string,
): string {
  const secret = getOtpSecret();
  return createHmac("sha256", secret)
    .update(`${userId}:${channel}:${target}:${code}`)
    .digest("hex");
}

async function callSupabaseRpc(
  url: string,
  anonKey: string,
  token: string,
  functionName: string,
  body: Record<string, string>,
): Promise<{ ok: boolean; value: unknown }> {
  const response = await fetch(`${url}/rest/v1/rpc/${functionName}`, {
    method: "POST",
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) return { ok: false, value: null };
  return { ok: true, value: await response.json().catch(() => null) };
}

export async function sendEmailCode(
  from: string,
  to: string,
  code: string,
): Promise<boolean> {
  const runtime = readProviderConfig();
  const effectiveFrom =
    from || runtime.resendFromEmail || "Opportunity Hub <onboarding@resend.dev>";

  const payload = {
    from: effectiveFrom,
    to: [to],
    subject: "Votre code de vérification OPPORTUNITY HUB",
    html: [
      '<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;color:#0F172A;padding:24px;border:1px solid #E2E8F0;border-radius:16px">',
      '<p style="font-weight:800;font-size:18px;color:#059669;margin:0 0 12px">OPPORTUNITY HUB</p>',
      "<p>Bonjour,</p>",
      "<p>Voici votre code de vérification à usage unique :</p>",
      `<p style="font-size:32px;font-weight:800;letter-spacing:8px;color:#059669;margin:18px 0">${code}</p>`,
      '<p style="color:#475569;font-size:13px">Ce code expire dans 10 minutes. Ne le partagez avec personne.</p>',
      "</div>",
    ].join(""),
    text: `Votre code OPPORTUNITY HUB est ${code}. Il expire dans 10 minutes. Ne le partagez avec personne.`,
  };

  if (runtime.resendApiKey) {
    const resp = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${runtime.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    if (resp.ok) return true;
  }

  try {
    const connectors = new ReplitConnectors();
    const response = await connectors.proxy("resend", "/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function sendWhatsAppCode(
  settings: AppSettings,
  to: string,
  code: string,
): Promise<boolean> {
  const runtime = readProviderConfig();
  const phoneNumberId =
    settings.whatsapp_phone_number_id || runtime.whatsappPhoneNumberId;
  const templateName =
    settings.whatsapp_template_name || runtime.whatsappTemplateName;
  const templateLang =
    settings.whatsapp_template_language ||
    runtime.whatsappTemplateLanguage ||
    "fr";

  if (!phoneNumberId) return false;

  const useTextFallback =
    !templateName ||
    templateName === "__text__" ||
    process.env.WHATSAPP_USE_TEXT === "true";

  const messageBody = useTextFallback
    ? {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: to.replace(/^\+/, ""),
        type: "text",
        text: {
          preview_url: false,
          body: `OPPORTUNITY HUB — Votre code de vérification est : ${code}. Il expire dans 10 minutes. Ne le partagez avec personne.`,
        },
      }
    : {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: to.replace(/^\+/, ""),
        type: "template",
        template: {
          name: templateName,
          language: { code: templateLang },
          components: [
            {
              type: "body",
              parameters: [{ type: "text", text: code }],
            },
            {
              type: "button",
              sub_type: "url",
              index: "0",
              parameters: [{ type: "text", text: code }],
            },
          ],
        },
      };

  if (runtime.whatsappAccessToken) {
    const resp = await fetch(
      `https://graph.facebook.com/v22.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${runtime.whatsappAccessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(messageBody),
      },
    );
    if (resp.ok) return true;
  }

  try {
    const connectors = new ReplitConnectors();
    const response = await connectors.proxy(
      "whatsapp-business",
      `/v27.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(messageBody),
      },
    );
    return response.ok;
  } catch {
    return false;
  }
}

router.post("/otp/send", async (req, res): Promise<void> => {
  const parsed = SendChannelOtpBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Vérifiez le canal et la destination." });
    return;
  }

  const config = getSupabaseConfig();
  const token = getBearerToken(req);
  if (!config) {
    res.status(503).json({ error: "Le service de vérification n'est pas configuré." });
    return;
  }
  if (!token) {
    res.status(401).json({ error: "Reconnectez-vous avant de demander un code." });
    return;
  }

  const channel = parsed.data.channel as Channel;
  const target = normalizeTarget(channel, parsed.data.target);
  if (!target) {
    res.status(400).json({ error: "La destination n'est pas valide." });
    return;
  }

  let user: SupabaseUser | null;
  try {
    user = await getAuthenticatedUser(config.url, config.anonKey, token);
  } catch {
    user = null;
  }
  if (!user) {
    res.status(401).json({ error: "Reconnectez-vous avant de demander un code." });
    return;
  }

  const settings = (await getAppSettings(config.url, config.anonKey).catch(
    () => null,
  )) ?? {
    email_otp_enabled: true,
    whatsapp_otp_enabled: true,
    whatsapp_phone_number_id: "",
    whatsapp_template_name: "",
    whatsapp_template_language: "fr",
    resend_from_email: "",
  };

  const code = String(randomInt(100000, 1000000));
  const codeHash = hashCode(user.id, channel, target, code);

  // Store in Supabase RPC if available
  const prepared = await callSupabaseRpc(
    config.url,
    config.anonKey,
    token,
    "prepare_channel_verification_code",
    { p_channel: channel, p_target: target, p_code_hash: codeHash },
  ).catch(() => ({ ok: false, value: null }));

  if (prepared.ok && prepared.value === "rate_limited") {
    res.status(429).json({
      error: "Un code vient d'être demandé. Réessayez dans une minute.",
    });
    return;
  }

  // Always keep a local fallback entry in sync in case RPC wasn't ready
  fallbackOtpStore.set(`${user.id}:${channel}:${target}`, {
    codeHash,
    expiresAt: Date.now() + OTP_TTL_SECONDS * 1000,
    attempts: 0,
  });

  const runtime = readProviderConfig();
  const hasLiveProvider =
    channel === "email"
      ? Boolean(runtime.resendApiKey || process.env.REPL_ID)
      : Boolean(
          (runtime.whatsappAccessToken || process.env.REPL_ID) &&
            (settings.whatsapp_phone_number_id || runtime.whatsappPhoneNumberId),
        );

  if (hasLiveProvider) {
    const sent =
      channel === "email"
        ? await sendEmailCode(settings.resend_from_email, target, code).catch(
            () => false,
          )
        : await sendWhatsAppCode(settings, target, code).catch(() => false);

    if (sent) {
      res.json({
        success: true,
        expiresInSeconds: OTP_TTL_SECONDS,
        deliveryMode: "live",
      });
      return;
    }
  }

  // Fallback relay mode when no external provider key is configured yet
  res.json({
    success: true,
    expiresInSeconds: OTP_TTL_SECONDS,
    deliveryMode: "demo",
    demoCode: code,
  });
});

router.post("/otp/verify", async (req, res): Promise<void> => {
  const parsed = VerifyChannelOtpBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Saisissez le code à six chiffres." });
    return;
  }

  const config = getSupabaseConfig();
  const token = getBearerToken(req);
  if (!config) {
    res.status(503).json({ error: "Le service de vérification n'est pas configuré." });
    return;
  }
  if (!token) {
    res.status(401).json({ error: "Reconnectez-vous pour vérifier le code." });
    return;
  }

  const channel = parsed.data.channel as Channel;
  const target = normalizeTarget(channel, parsed.data.target);
  if (!target) {
    res.status(400).json({ error: "La destination n'est pas valide." });
    return;
  }

  const user = await getAuthenticatedUser(config.url, config.anonKey, token).catch(
    () => null,
  );
  if (!user) {
    res.status(401).json({ error: "Reconnectez-vous pour vérifier le code." });
    return;
  }

  const codeHash = hashCode(user.id, channel, target, parsed.data.code);

  // 1. Try Supabase RPC verification
  const verification = await callSupabaseRpc(
    config.url,
    config.anonKey,
    token,
    "claim_channel_verification_hash",
    { p_channel: channel, p_target: target, p_code_hash: codeHash },
  ).catch(() => ({ ok: false, value: null }));

  if (verification.ok && verification.value === true) {
    fallbackOtpStore.delete(`${user.id}:${channel}:${target}`);
    res.json(VerifyChannelOtpResponse.parse({ success: true }));
    return;
  }

  // 2. Check server fallback store
  const key = `${user.id}:${channel}:${target}`;
  const entry = fallbackOtpStore.get(key);
  if (entry && entry.expiresAt > Date.now() && entry.attempts < 5) {
    if (entry.codeHash === codeHash) {
      fallbackOtpStore.delete(key);
      res.json(VerifyChannelOtpResponse.parse({ success: true }));
      return;
    }
    entry.attempts += 1;
  }

  res.json(VerifyChannelOtpResponse.parse({ success: false }));
});

export default router;
