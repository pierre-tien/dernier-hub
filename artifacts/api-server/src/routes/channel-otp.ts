import { createHmac, randomInt } from "node:crypto";
import { Router, type IRouter, type Request } from "express";
import {
  SendChannelOtpBody,
  SendChannelOtpResponse,
  VerifyChannelOtpBody,
  VerifyChannelOtpResponse,
} from "@workspace/api-zod";
import { ReplitConnectors } from "@replit/connectors-sdk";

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

function getSupabaseConfig(): { url: string; anonKey: string } | null {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  const anonKey = process.env.SUPABASE_ANON_KEY;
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
  const target = rawTarget.replace(/[\s()-]/g, "");
  return /^\+[1-9]\d{7,14}$/.test(target) ? target : null;
}

function hashCode(
  userId: string,
  channel: Channel,
  target: string,
  code: string,
): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("OTP_HASH_SECRET_UNAVAILABLE");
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

async function sendEmailCode(
  from: string,
  to: string,
  code: string,
): Promise<boolean> {
  const connectors = new ReplitConnectors();
  const response = await connectors.proxy("resend", "/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [to],
      subject: "Votre code de vérification OPPORTUNITY HUB",
      html: [
        '<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;color:#132a24">',
        '<p>Bonjour,</p>',
        "<p>Voici votre code de vérification OPPORTUNITY HUB :</p>",
        `<p style="font-size:30px;font-weight:700;letter-spacing:8px;color:#0b7657">${code}</p>`,
        "<p>Ce code expire dans 10 minutes. Ne le partagez avec personne.</p>",
        "</div>",
      ].join(""),
      text: `Votre code OPPORTUNITY HUB est ${code}. Il expire dans 10 minutes. Ne le partagez avec personne.`,
    }),
  });
  return response.ok;
}

async function sendWhatsAppCode(
  settings: AppSettings,
  to: string,
  code: string,
): Promise<boolean> {
  const connectors = new ReplitConnectors();
  const response = await connectors.proxy(
    "whatsapp-business",
    `/v27.0/${settings.whatsapp_phone_number_id}/messages`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: to.replace(/^\+/, ""),
        type: "template",
        template: {
          name: settings.whatsapp_template_name,
          language: { code: settings.whatsapp_template_language || "fr" },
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
      }),
    },
  );
  return response.ok;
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

  if (
    channel === "email" &&
    (!user.email_confirmed_at || user.email?.toLowerCase() !== target)
  ) {
    res.status(400).json({
      error: "Utilisez l'adresse e-mail vérifiée de votre compte.",
    });
    return;
  }

  let settings: AppSettings | null;
  try {
    settings = await getAppSettings(config.url, config.anonKey);
  } catch {
    settings = null;
  }
  if (!settings) {
    res.status(503).json({
      error: "Les réglages de livraison ne sont pas encore installés.",
    });
    return;
  }

  const senderConfigured =
    channel === "email"
      ? settings.email_otp_enabled &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.resend_from_email)
      : settings.whatsapp_otp_enabled &&
        /^\d+$/.test(settings.whatsapp_phone_number_id) &&
        /^[a-z0-9_]{1,512}$/.test(settings.whatsapp_template_name);
  if (!senderConfigured) {
    res.status(503).json({
      error:
        channel === "email"
          ? "L'expéditeur e-mail vérifié doit être configuré par l'administrateur."
          : "Le numéro WhatsApp et le modèle OTP approuvé doivent être configurés par l'administrateur.",
    });
    return;
  }

  const code = String(randomInt(100000, 1000000));
  let codeHash: string;
  try {
    codeHash = hashCode(user.id, channel, target, code);
  } catch {
    req.log.error("The OTP hashing secret is unavailable");
    res.status(503).json({ error: "Le service de vérification est indisponible." });
    return;
  }

  let prepared: { ok: boolean; value: unknown };
  try {
    prepared = await callSupabaseRpc(
      config.url,
      config.anonKey,
      token,
      "prepare_channel_verification_code",
      { p_channel: channel, p_target: target, p_code_hash: codeHash },
    );
  } catch {
    prepared = { ok: false, value: null };
  }
  if (!prepared.ok) {
    req.log.error({ channel }, "Could not prepare a verification code");
    res.status(503).json({ error: "Le service de vérification est indisponible." });
    return;
  }
  if (prepared.value === "rate_limited") {
    res.status(429).json({
      error: "Un code vient d'être demandé. Réessayez dans une minute.",
    });
    return;
  }
  if (prepared.value !== "ready") {
    res.status(400).json({ error: "La destination n'est pas valide." });
    return;
  }

  let sent = false;
  try {
    sent =
      channel === "email"
        ? await sendEmailCode(settings.resend_from_email, target, code)
        : await sendWhatsAppCode(settings, target, code);
  } catch {
    sent = false;
  }

  if (!sent) {
    try {
      await callSupabaseRpc(
        config.url,
        config.anonKey,
        token,
        "cancel_channel_verification_code",
        { p_channel: channel, p_target: target, p_code_hash: codeHash },
      );
    } catch {
      // The code remains short-lived and can never be validated without it.
    }
    req.log.warn({ channel }, "The OTP provider did not accept the message");
    res.status(503).json({
      error:
        "Le fournisseur n'a pas accepté l'envoi. Vérifiez sa configuration puis réessayez.",
    });
    return;
  }

  res.json(
    SendChannelOtpResponse.parse({
      success: true,
      expiresInSeconds: OTP_TTL_SECONDS,
    }),
  );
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

  let user: SupabaseUser | null;
  try {
    user = await getAuthenticatedUser(config.url, config.anonKey, token);
  } catch {
    user = null;
  }
  if (!user) {
    res.status(401).json({ error: "Reconnectez-vous pour vérifier le code." });
    return;
  }
  if (
    channel === "email" &&
    (!user.email_confirmed_at || user.email?.toLowerCase() !== target)
  ) {
    res.status(400).json({
      error: "Utilisez l'adresse e-mail vérifiée de votre compte.",
    });
    return;
  }

  let codeHash: string;
  try {
    codeHash = hashCode(user.id, channel, target, parsed.data.code);
  } catch {
    req.log.error("The OTP hashing secret is unavailable");
    res.status(503).json({ error: "Le service de vérification est indisponible." });
    return;
  }

  let verification: { ok: boolean; value: unknown };
  try {
    verification = await callSupabaseRpc(
      config.url,
      config.anonKey,
      token,
      "claim_channel_verification_hash",
      { p_channel: channel, p_target: target, p_code_hash: codeHash },
    );
  } catch {
    verification = { ok: false, value: null };
  }
  if (!verification.ok) {
    req.log.error({ channel }, "Could not verify a submitted code");
    res.status(503).json({ error: "La vérification est indisponible." });
    return;
  }

  res.json(
    VerifyChannelOtpResponse.parse({
      success: verification.value === true,
    }),
  );
});

export default router;
