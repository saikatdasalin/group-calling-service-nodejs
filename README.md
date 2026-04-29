# CWAVE PTT Backend

Backend server for the CWAVE Push-to-Talk (PTT) group calling app. Provides a REST API for authentication and resource management plus a WebSocket signaling server for real-time PTT and private call coordination.

## Features

- JWT-based authentication (register / login / `me`)
- User, Company, and Group management
- WebSocket signaling for:
  - Group join/leave
  - Push-to-Talk floor control (single-speaker lock per group)
  - Private 1:1 calls (request / accept / reject / hangup)
  - Private PTT sessions
  - WebRTC offer / answer / ICE candidate relay
- MongoDB persistence via Mongoose
- mediasoup dependency for SFU/WebRTC media handling
- Heartbeat (ping/pong) keepalive for stale connection cleanup

## Tech Stack

- **Runtime:** Node.js
- **Framework:** Express 5
- **Database:** MongoDB (Mongoose ODM)
- **Realtime:** `ws` (WebSocket)
- **Media:** mediasoup
- **Auth:** jsonwebtoken + bcryptjs

## Project Structure

```
backend/
├── index.js                  # Entry point: HTTP + WebSocket server
├── package.json
├── .env                      # Environment variables (not committed)
└── src/
    ├── config/
    │   └── database.js       # MongoDB connection
    ├── controllers/          # Route handlers
    │   ├── authController.js
    │   ├── userController.js
    │   ├── companyController.js
    │   └── groupController.js
    ├── middleware/
    │   └── authMiddleware.js # JWT verification middleware
    ├── models/               # Mongoose schemas
    │   ├── User.js
    │   ├── Company.js
    │   ├── Group.js
    │   ├── VoiceSession.js
    │   └── index.js
    ├── routes/               # Express routers
    │   ├── authRoutes.js
    │   ├── userRoutes.js
    │   ├── companyRoutes.js
    │   └── groupRoutes.js
    └── services/
        └── authService.js    # JWT sign/verify helpers
```

## Getting Started

### Prerequisites

- Node.js 18+
- npm
- A MongoDB instance (local or Atlas)

### Install

```bash
npm install
```

### Configure environment

Create a `.env` file in the project root:

```env
PORT=3000
JWT_SECRET=replace-with-a-strong-random-secret
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/<dbname>?retryWrites=true&w=majority
```

### Run

```bash
# Development (auto-restart on changes)
npm run dev

# Production
npm start
```

The server listens on `http://0.0.0.0:${PORT}` (default `3000`). The same port serves the WebSocket signaling endpoint.

## REST API

All authenticated endpoints expect an `Authorization: Bearer <token>` header.

### Auth — `/api/auth`

| Method | Path        | Auth | Description           |
| ------ | ----------- | ---- | --------------------- |
| POST   | `/register` | No   | Create a new user     |
| POST   | `/login`    | No   | Returns a JWT         |
| GET    | `/me`       | Yes  | Current user profile  |

### Users — `/api/user`

| Method | Path       | Auth | Description           |
| ------ | ---------- | ---- | --------------------- |
| GET    | `/profile` | Yes  | Authenticated profile |
| GET    | `/`        | Yes  | List users            |
| POST   | `/`        | Yes  | Create user           |
| PUT    | `/:id`     | Yes  | Update user           |
| DELETE | `/:id`     | Yes  | Delete user           |

### Companies — `/api/companies`

| Method | Path   | Auth | Description       |
| ------ | ------ | ---- | ----------------- |
| POST   | `/`    | Yes  | Create company    |
| GET    | `/`    | Yes  | List companies    |
| GET    | `/:id` | Yes  | Get one company   |
| PUT    | `/:id` | Yes  | Update company    |
| DELETE | `/:id` | Yes  | Delete company    |

### Groups — `/api/groups`

| Method | Path            | Auth | Description              |
| ------ | --------------- | ---- | ------------------------ |
| POST   | `/`             | Yes  | Create group             |
| GET    | `/`             | Yes  | List groups              |
| GET    | `/:id`          | Yes  | Get one group            |
| PUT    | `/:id`          | Yes  | Update group             |
| DELETE | `/:id`          | Yes  | Delete group             |
| POST   | `/add-user`     | Yes  | Add user to group        |
| POST   | `/remove-user`  | Yes  | Remove user from group   |

## WebSocket Protocol

Connect to `ws://<host>:${PORT}`. All messages are JSON with a `type` field.

### Client → Server

| `type`                    | Payload                          | Notes                                      |
| ------------------------- | -------------------------------- | ------------------------------------------ |
| `login`                   | `{ userId, token }`              | Must be sent first; `token` is a JWT       |
| `ping`                    | `{}`                             | App-level keepalive                        |
| `join_group`              | `{ groupId }`                    | Leaves any current group automatically     |
| `leave_group`             | `{ groupId }`                    |                                            |
| `request_to_talk`         | `{}`                             | Acquires the group talk lock if free       |
| `stop_talking`            | `{}`                             | Releases the group talk lock               |
| `offer` / `answer` / `candidate` | `{ targetId, ... }`       | WebRTC signaling, relayed to `targetId`    |
| `private-call-request`    | `{ targetId, ... }`              |                                            |
| `private-call-accepted`   | `{ targetId, ... }`              |                                            |
| `private-call-rejected`   | `{ targetId, ... }`              |                                            |
| `private-call-hangup`     | `{ targetId, ... }`              |                                            |
| `private-ptt-start`       | `{ targetId }`                   | Acquires private session talk lock         |
| `private-ptt-stop`        | `{ targetId }`                   | Releases private session talk lock         |
| `call_ended`              | `{ targetId }`                   |                                            |

### Server → Client

| `type`                          | Notes                                       |
| ------------------------------- | ------------------------------------------- |
| `login_success` / `login_failed`| Result of `login`                           |
| `pong`                          | Reply to `ping`                             |
| `group_joined`                  | `{ groupId, members[] }`                    |
| `user_joined_group` / `user_left_group` | Group membership change broadcast    |
| `permission_to_talk` / `talk_denied`    | Result of `request_to_talk`         |
| `speaker_started` / `speaker_stopped`   | Floor change broadcast              |
| `permission-to-talk-private` / `talk-denied-private` | Private PTT result     |
| `private-speaker-started` / `private-speaker-stopped` | Private PTT broadcast |
| `call_ended`                    | Forwarded call termination                  |

The server also pings each socket every 30s and terminates connections that fail to respond.

## Scripts

| Command       | Description                          |
| ------------- | ------------------------------------ |
| `npm start`   | Run the server with Node             |
| `npm run dev` | Run with nodemon (auto-restart)      |

## Security Notes

- Never commit `.env`. Rotate `JWT_SECRET` and database credentials if they are ever exposed.
- Use TLS (HTTPS / WSS) in production via a reverse proxy (nginx, Caddy, etc.).
- Restrict CORS to known origins before deploying.

## License

ISC
