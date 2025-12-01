import * as Joi from 'joi';

export const envSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  JWT_SECRET: Joi.string().required(),
  MONGO_URI: Joi.string().required(),
  REDIS_URL: Joi.string().required(),
  WEBSOCKET_ORIGIN: Joi.string().required(),
  WIDGET_SECRET: Joi.string().required(),
  PORT: Joi.number().default(3000),
});
