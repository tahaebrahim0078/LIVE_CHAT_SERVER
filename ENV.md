# Environment Variables

## Development (.env)

```env
# Application
NODE_ENV=development
PORT=3000

# JWT Authentication
JWT_SECRET=change-me-to-a-secure-random-string-in-production

# Database - MongoDB Atlas
MONGO_URI=mongodb+srv://username:password@cluster.mongodb.net/mv-eaas?retryWrites=true&w=majority

# WebSocket
WEBSOCKET_ORIGIN=http://localhost:3000

# Widget
WIDGET_SECRET=change-me-to-a-secure-random-string-in-production
```

## Production (.env.production)

```env
# Application
NODE_ENV=production
PORT=3000

# JWT Authentication
JWT_SECRET=REPLACE_WITH_SECURE_RANDOM_STRING_MIN_32_CHARS

# Database - MongoDB Atlas
MONGO_URI=mongodb+srv://username:password@cluster.mongodb.net/mv-eaas?retryWrites=true&w=majority

# WebSocket
WEBSOCKET_ORIGIN=https://your-domain.com

# Widget
WIDGET_SECRET=REPLACE_WITH_SECURE_RANDOM_STRING_MIN_32_CHARS
```

## Cloud Services Setup

This project uses cloud services for database:

- **MongoDB Atlas**: Get your connection string from [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)

Agent status management uses in-memory storage for optimal serverless deployment performance.

All configuration is done through the `.env` file.
