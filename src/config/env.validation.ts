import * as Joi from 'joi';

export const envValidationSchema = Joi.object({
  // App
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().default(3000),
  

  // Database
  DATABASE_URL: Joi.string().required(),

  // Redis
  REDIS_URL: Joi.string().required(),

  // JWT
  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  JWT_ACCESS_EXPIRES_IN: Joi.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('30d'),

  // WhatsApp
 // WhatsApp / Meta
META_APP_ID: Joi.string().allow('').optional(),
META_APP_SECRET: Joi.string().allow('').optional(),
META_WEBHOOK_VERIFY_TOKEN: Joi.string().allow('').optional(),
META_API_VERSION: Joi.string().default('v18.0'),
WHATSAPP_PHONE_NUMBER_ID: Joi.string().allow('').optional(),
WHATSAPP_TEMP_ACCESS_TOKEN: Joi.string().allow('').optional(),
WHATSAPP_EMBEDDED_SIGNUP_CONFIG_ID: Joi.string().allow('').optional(),

  // Storage
  CLOUDINARY_CLOUD_NAME: Joi.string().allow('').optional(),
  CLOUDINARY_API_KEY: Joi.string().allow('').optional(),
  CLOUDINARY_API_SECRET: Joi.string().allow('').optional(),

  // Email
  SENDGRID_API_KEY: Joi.string().allow('').optional(),
  EMAIL_FROM: Joi.string().email().default('noreply@proppulse.io'),

  // Paystack
  PAYSTACK_SECRET_KEY: Joi.string().allow('').optional(),
  PAYSTACK_WEBHOOK_SECRET: Joi.string().allow('').optional(),

  // Flutterwave
  FLUTTERWAVE_SECRET_KEY: Joi.string().allow('').optional(),
  FLUTTERWAVE_WEBHOOK_HASH: Joi.string().allow('').optional(),

  // Google OAuth
GOOGLE_CLIENT_ID: Joi.string().optional(),
GOOGLE_CLIENT_SECRET: Joi.string().optional(),
GOOGLE_CALLBACK_URL: Joi.string().optional(),
FRONTEND_URL: Joi.string().uri().required(),
});

