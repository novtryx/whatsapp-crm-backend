import { registerAs } from '@nestjs/config';

export default registerAs('whatsapp', () => ({
  appId: process.env.META_APP_ID,
  appSecret: process.env.META_APP_SECRET,
  webhookVerifyToken: process.env.META_WEBHOOK_VERIFY_TOKEN,
  apiVersion: process.env.META_API_VERSION ?? 'v18.0',
  graphUrl: `https://graph.facebook.com/${process.env.META_API_VERSION ?? 'v18.0'}`,
  defaultPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID,
  defaultAccessToken: process.env.WHATSAPP_TEMP_ACCESS_TOKEN,
  embeddedSignupConfigId: process.env.WHATSAPP_EMBEDDED_SIGNUP_CONFIG_ID,
}));