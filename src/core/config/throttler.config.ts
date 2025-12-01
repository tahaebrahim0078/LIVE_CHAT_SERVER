export const throttlerConfig = {
  ttl: 60, // Time window in seconds
  limit: 100, // Maximum number of requests per window
};

export const widgetThrottlerConfig = {
  default: {
    ttl: 60,
    limit: 30, // Lower limit for widget endpoints
  },
};

export const messageThrottlerConfig = {
  default: {
    ttl: 60,
    limit: 50, // 50 messages per minute
  },
};
