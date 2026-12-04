import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export interface RuntimeProviderConfig {
  whatsappAccessToken: string;
  whatsappPhoneNumberId: string;
  whatsappTemplateName: string;
  whatsappTemplateLanguage: string;
  resendApiKey: string;
  resendFromEmail: string;
}

const CONFIG_PATH = path.resolve(process.cwd(), ".env.providers.json");

export function readProviderConfig(): RuntimeProviderConfig {
  let fileData: Partial<RuntimeProviderConfig> = {};
  try {
    if (existsSync(CONFIG_PATH)) {
      fileData = JSON.parse(
        readFileSync(CONFIG_PATH, "utf8"),
      ) as Partial<RuntimeProviderConfig>;
    }
  } catch {
    fileData = {};
  }

  return {
    whatsappAccessToken:
      process.env.WHATSAPP_ACCESS_TOKEN ??
      process.env.WHATSAPP_TOKEN ??
      fileData.whatsappAccessToken ??
      "",
    whatsappPhoneNumberId:
      process.env.WHATSAPP_PHONE_NUMBER_ID ??
      fileData.whatsappPhoneNumberId ??
      "",
    whatsappTemplateName:
      process.env.WHATSAPP_TEMPLATE_NAME ??
      fileData.whatsappTemplateName ??
      "",
    whatsappTemplateLanguage:
      process.env.WHATSAPP_TEMPLATE_LANGUAGE ??
      fileData.whatsappTemplateLanguage ??
      "fr",
    resendApiKey: process.env.RESEND_API_KEY ?? fileData.resendApiKey ?? "",
    resendFromEmail:
      process.env.RESEND_FROM_EMAIL ?? fileData.resendFromEmail ?? "",
  };
}

export function saveProviderConfig(
  patch: Partial<RuntimeProviderConfig>,
): RuntimeProviderConfig {
  const current = readProviderConfig();
  const next: RuntimeProviderConfig = {
    whatsappAccessToken:
      patch.whatsappAccessToken !== undefined
        ? patch.whatsappAccessToken.trim()
        : current.whatsappAccessToken,
    whatsappPhoneNumberId:
      patch.whatsappPhoneNumberId !== undefined
        ? patch.whatsappPhoneNumberId.trim()
        : current.whatsappPhoneNumberId,
    whatsappTemplateName:
      patch.whatsappTemplateName !== undefined
        ? patch.whatsappTemplateName.trim()
        : current.whatsappTemplateName,
    whatsappTemplateLanguage:
      patch.whatsappTemplateLanguage !== undefined
        ? patch.whatsappTemplateLanguage.trim() || "fr"
        : current.whatsappTemplateLanguage,
    resendApiKey:
      patch.resendApiKey !== undefined
        ? patch.resendApiKey.trim()
        : current.resendApiKey,
    resendFromEmail:
      patch.resendFromEmail !== undefined
        ? patch.resendFromEmail.trim()
        : current.resendFromEmail,
  };
  writeFileSync(CONFIG_PATH, JSON.stringify(next, null, 2), "utf8");
  return next;
}
