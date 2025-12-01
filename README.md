# CRM Server - Real-time Chat SaaS

Scalable real-time chat SaaS infrastructure with widget → customer → agent dashboard → admin/owner dashboard flow.

## Architecture

- **Clean Architecture**: Controllers → Use-cases/Services → Repositories → Infrastructure/DB
- **Single MongoDB Database**: Multi-tenant via `businessId` field on main entities
- **Redis**: Agent status management (online/offline, current conversation)
- **WebSocket**: Real-time communication via Socket.IO

## Tech Stack

- NestJS (TypeScript)
- MongoDB (Mongoose)
- Redis (ioredis)
- Socket.IO (WebSocket)
- JWT Authentication
- Winston Logger

## Project Structure

```
src/
├─ config/              # Configuration & ENV validation
├─ core/                # Core infrastructure
│  ├─ domain/           # Domain entities (pure TS)
│  ├─ infra/            # Infrastructure (DB, Redis, Logger, WebSocket)
│  ├─ utils/            # Utilities
│  └─ middlewares/      # Global middlewares
├─ modules/             # Feature modules
│  ├─ business/         # Business/tenant management
│  ├─ auth/             # JWT authentication
│  ├─ user/             # Owner/admin/agent users
│  ├─ customer/         # Customer management & widget
│  ├─ conversation/     # Conversation lifecycle
│  ├─ message/          # Message persistence
│  ├─ agent/            # Agent status (Redis)
│  ├─ admin/            # Admin operations
│  └─ analytics/        # Analytics & metrics
└─ shared/              # Shared DTOs, types, constants
```

## Setup

### Prerequisites

- Node.js 18+
- Docker & Docker Compose
- npm

### Installation

1. Clone the repository
2. Install dependencies:

   ```bash
   npm install
   ```

3. Create `.env` file (copy from `.env.example`):

   ```env
   JWT_SECRET=change_me
   MONGO_URI=mongodb://localhost:27017/mv-eaas
   REDIS_URL=redis://localhost:6379
   WEBSOCKET_ORIGIN=http://localhost:3000
   NODE_ENV=development
   ```

4. Start MongoDB and Redis:

   ```bash
   docker-compose up -d
   ```

5. Run the application:
   ```bash
   npm run start:dev
   ```

## API Endpoints

### Widget Init

**POST** `/widget/init`

Initialize widget and get customer/conversation.

**Request Body:**

```json
{
  "businessPublicKey": "string",
  "externalId": "string (optional)",
  "sessionToken": "string (optional)",
  "customer": {
    "name": "string (optional)",
    "email": "string (optional)",
    "phone": "string (optional)",
    "avatar": "string (optional)",
    "metadata": "object (optional)"
  }
}
```

**Response:**

```json
{
  "customer": {
    "id": "string",
    "externalId": "string",
    "name": "string",
    "email": "string",
    "phone": "string",
    "avatar": "string"
  },
  "conversationId": "string"
}
```

### Authentication

**POST** `/auth/login`

Login for owners/admins/agents.

**Request Body:**

```json
{
  "email": "string",
  "password": "string"
}
```

**Response:**

```json
{
  "access_token": "string"
}
```

### Analytics

**GET** `/analytics/business/:businessId`

Get business metrics (AHT, FRT, status counts).

**GET** `/analytics/agent/:businessId/:agentId`

Get agent-specific metrics.

## WebSocket

### Connection

**Users (Owner/Admin/Agent):**

```javascript
const socket = io('http://localhost:3000', {
  auth: {
    token: 'JWT_TOKEN',
  },
});
```

**Customers:**

```javascript
const socket = io('http://localhost:3000', {
  auth: {
    businessPublicKey: 'PUBLIC_KEY',
    externalId: 'CUSTOMER_EXTERNAL_ID',
  },
});
```

### Events

**Send Message:**

```javascript
socket.emit('message:send', {
  conversationId: 'CONVERSATION_ID',
  content: 'Message text',
});
```

**Join Conversation:**

```javascript
socket.emit('conversation:join', {
  conversationId: 'CONVERSATION_ID',
});
```

**Receive Message:**

```javascript
socket.on('message:new', (message) => {
  console.log(message);
});
```

## Database Collections

- `businesses` - Business/tenant entities
- `users` - Owner/admin/agent users
- `customers` - Widget visitors & logged-in site users
- `conversations` - Chat sessions
- `messages` - Chat messages

## Redis Keys

- `agent:{businessId}:{agentId}:status` - Agent status (online, lastSeen, currentConversationId)

## Development

- **Linting**: `npm run lint`
- **Formatting**: `npm run format`
- **Tests**: `npm run test`
- **Build**: `npm run build`

## License

UNLICENSED
