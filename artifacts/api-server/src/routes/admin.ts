import { createHash, createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { Router, type IRouter, type Request } from "express";
import { getSupabaseConfig, sendEmailCode, sendWhatsAppCode } from "./channel-otp";
import { readProviderConfig, saveProviderConfig } from "../lib/provider-config";

const router: IRouter = Router();

const AUTHORIZED_ADMIN_EMAIL = (
  process.env.ADMIN_EMAIL ?? "pierretchalla41@gmail.com"
)
  .trim()
  .toLowerCase();

const ADMIN_PASSWORD_SECRET = process.env.ADMIN_PASSWORD ?? "Tien12*#";
const ADMIN_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

function sha256(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

function getSigningKey(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "opportunity-hub-admin-signing-key"
  );
}

function signAdminToken(email: string): string {
  const payload = Buffer.from(
    JSON.stringify({ email, exp: Date.now() + ADMIN_TOKEN_TTL_MS }),
    "utf8",
  ).toString("base64url");
  const sig = createHmac("sha256", getSigningKey())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifyAdminToken(token: string): boolean {
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = createHmac("sha256", getSigningKey())
    .update(payload)
    .digest("base64url");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as { email?: string; exp?: number };
    return (
      parsed.email?.toLowerCase() === AUTHORIZED_ADMIN_EMAIL &&
      typeof parsed.exp === "number" &&
      parsed.exp > Date.now()
    );
  } catch {
    return false;
  }
}

async function isAdminAuthorized(req: Request): Promise<boolean> {
  const adminHeader = req.get("x-admin-token");
  if (adminHeader && verifyAdminToken(adminHeader)) {
    return true;
  }
  const authMatch = /^Bearer\s+(.+)$/i.exec(req.get("authorization") ?? "");
  const bearer = authMatch?.[1];
  const config = getSupabaseConfig();
  if (!bearer || !config) return false;
  try {
    const resp = await fetch(`${config.url}/auth/v1/user`, {
      headers: { apikey: config.anonKey, Authorization: `Bearer ${bearer}` },
    });
    if (!resp.ok) return false;
    const user = (await resp.json()) as {
      email?: string;
      email_confirmed_at?: string | null;
    };
    return (
      user.email?.toLowerCase() === AUTHORIZED_ADMIN_EMAIL &&
      Boolean(user.email_confirmed_at)
    );
  } catch {
    return false;
  }
}

async function ensureSupabaseAdminAccount(password: string): Promise<boolean> {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const config = getSupabaseConfig();
  if (!serviceKey || !config) return false;
  try {
    const createResp = await fetch(`${config.url}/auth/v1/admin/users`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: AUTHORIZED_ADMIN_EMAIL,
        password,
        email_confirm: true,
        user_metadata: { role: "admin" },
      }),
    });
    if (createResp.ok) return true;
    const listResp = await fetch(
      `${config.url}/auth/v1/admin/users?page=1&per_page=100`,
      {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
      },
    );
    if (!listResp.ok) return false;
    const listData = (await listResp.json()) as {
      users?: Array<{ id: string; email?: string }>;
    };
    const existing = listData.users?.find(
      (u) => u.email?.toLowerCase() === AUTHORIZED_ADMIN_EMAIL,
    );
    if (!existing) return false;
    const updateResp = await fetch(
      `${config.url}/auth/v1/admin/users/${existing.id}`,
      {
        method: "PUT",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          password,
          email_confirm: true,
        }),
      },
    );
    return updateResp.ok;
  } catch {
    return false;
  }
}

router.post("/admin/login", async (req, res): Promise<void> => {
  const body = req.body as { email?: unknown; password?: unknown } | undefined;
  if (
    !body ||
    typeof body.email !== "string" ||
    typeof body.password !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim()) ||
    body.password.length === 0
  ) {
    res.status(400).json({ authorized: false, error: "Identifiants requis." });
    return;
  }
  const email = body.email.trim().toLowerCase();
  const password = body.password;

  const emailOk = timingSafeEqual(sha256(email), sha256(AUTHORIZED_ADMIN_EMAIL));
  const passwordOk = timingSafeEqual(
    sha256(password),
    sha256(ADMIN_PASSWORD_SECRET),
  );

  if (!emailOk || !passwordOk) {
    res.status(401).json({
      authorized: false,
      error: "Accès refusé. Seul l'administrateur autorisé peut se connecter.",
    });
    return;
  }

  const supabaseSynced = await ensureSupabaseAdminAccount(password);
  const token = signAdminToken(email);
  res.json({
    authorized: true,
    email,
    token,
    supabaseSynced,
  });
});

router.get("/admin/status", async (req, res): Promise<void> => {
  if (!(await isAdminAuthorized(req))) {
    res.status(401).json({ error: "Accès non autorisé." });
    return;
  }
  const runtime = readProviderConfig();
  res.json({
    whatsappTokenConfigured: Boolean(runtime.whatsappAccessToken),
    resendKeyConfigured: Boolean(runtime.resendApiKey),
    replitConnectorRuntime: Boolean(process.env.REPL_ID),
    supabaseServiceRoleConfigured: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    sessionSecretConfigured: Boolean(process.env.SESSION_SECRET),
  });
});

router.post("/admin/providers-config", async (req, res): Promise<void> => {
  if (!(await isAdminAuthorized(req))) {
    res.status(401).json({ error: "Accès non autorisé." });
    return;
  }
  const body = req.body as Record<string, unknown> | undefined;
  const saved = saveProviderConfig({
    whatsappAccessToken:
      typeof body?.whatsappAccessToken === "string"
        ? body.whatsappAccessToken
        : undefined,
    whatsappPhoneNumberId:
      typeof body?.whatsappPhoneNumberId === "string"
        ? body.whatsappPhoneNumberId
        : undefined,
    whatsappTemplateName:
      typeof body?.whatsappTemplateName === "string"
        ? body.whatsappTemplateName
        : undefined,
    whatsappTemplateLanguage:
      typeof body?.whatsappTemplateLanguage === "string"
        ? body.whatsappTemplateLanguage
        : undefined,
    resendApiKey:
      typeof body?.resendApiKey === "string" ? body.resendApiKey : undefined,
    resendFromEmail:
      typeof body?.resendFromEmail === "string"
        ? body.resendFromEmail
        : undefined,
  });
  res.json({
    ok: true,
    whatsappTokenConfigured: Boolean(saved.whatsappAccessToken),
    resendKeyConfigured: Boolean(saved.resendApiKey),
  });
});

router.post("/admin/test-otp", async (req, res): Promise<void> => {
  if (!(await isAdminAuthorized(req))) {
    res.status(401).json({ error: "Accès non autorisé." });
    return;
  }
  const raw = req.body as Record<string, unknown> | undefined;
  const channel = raw?.channel;
  const target = typeof raw?.target === "string" ? raw.target.trim() : "";
  if (
    (channel !== "email" && channel !== "whatsapp") ||
    target.length < 5
  ) {
    res.status(400).json({ ok: false, error: "Paramètres de test invalides." });
    return;
  }
  const code = String(randomInt(100000, 1000000));
  const data = {
    channel,
    target,
    whatsapp_phone_number_id:
      typeof raw?.whatsapp_phone_number_id === "string"
        ? raw.whatsapp_phone_number_id
        : "",
    whatsapp_template_name:
      typeof raw?.whatsapp_template_name === "string"
        ? raw.whatsapp_template_name
        : "",
    whatsapp_template_language:
      typeof raw?.whatsapp_template_language === "string"
        ? raw.whatsapp_template_language
        : "fr",
    resend_from_email:
      typeof raw?.resend_from_email === "string" ? raw.resend_from_email : "",
  };
  try {
    const ok =
      data.channel === "email"
        ? await sendEmailCode(data.resend_from_email, data.target, code)
        : await sendWhatsAppCode(
            {
              email_otp_enabled: true,
              whatsapp_otp_enabled: true,
              whatsapp_phone_number_id: data.whatsapp_phone_number_id,
              whatsapp_template_name: data.whatsapp_template_name || "__text__",
              whatsapp_template_language: data.whatsapp_template_language || "fr",
              resend_from_email: data.resend_from_email,
            },
            data.target,
            code,
          );
    if (!ok) {
      res.status(503).json({
        ok: false,
        error:
          "Le fournisseur n'a pas accepté le message de test. Vérifiez vos identifiants API et variables d'environnement.",
      });
      return;
    }
    res.json({ ok: true, message: "Message de test envoyé avec succès." });
  } catch {
    res.status(503).json({
      ok: false,
      error: "Erreur lors du test d'envoi.",
    });
  }
});

export default router;
