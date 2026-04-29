import express, { Request, Response } from 'express';
import dotenv from 'dotenv';
import http from 'http';
import WebSocket from 'ws';
import cors from 'cors';
import connectDB from './src/config/database';
import './src/models';
import authRoutes from './src/routes/authRoutes';
import userRoutes from './src/routes/userRoutes';
import companyRoutes from './src/routes/companyRoutes';
import groupRoutes from './src/routes/groupRoutes';
import authService from './src/services/authService';

dotenv.config();

interface PttWebSocket extends WebSocket {
  isAlive?: boolean;
}

const app = express();
const PORT: number = Number(process.env.PORT) || 3000;

app.use(express.json());
app.use(cors());

app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/companies', companyRoutes);
app.use('/api/groups', groupRoutes);

app.get('/', (req: Request, res: Response) => {
  res.send('CWAVE PTT Server is running!');
});

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const clients: Map<string, PttWebSocket> = new Map();
const groups: Map<string, Set<string>> = new Map();
const talkLocks: Map<string, string> = new Map();
const privateTalkLocks: Map<string, string> = new Map();

wss.on('connection', (ws: PttWebSocket) => {
  console.log('Client connected');
  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });

  let userId: string | null = null;
  let currentGroupId: string | null = null;

  const getPrivateSessionId = (user1: string, user2: string): string =>
    [user1, user2].sort().join('-');

  ws.on('message', (message: WebSocket.RawData) => {
    try {
      const data = JSON.parse(message.toString());

      switch (data.type) {
        case 'login': {
          const { userId: clientUserId, token } = data;
          if (!token) {
            ws.send(
              JSON.stringify({
                type: 'login_failed',
                message: 'Authentication token missing.',
              })
            );
            return;
          }

          console.log('Server JWT_SECRET:', process.env.JWT_SECRET);
          const decodedToken = authService.verifyToken(token);
          console.log('Decoded Token:', decodedToken);
          if (!decodedToken) {
            ws.send(
              JSON.stringify({
                type: 'login_failed',
                message: 'Invalid or expired token.',
              })
            );
            return;
          }

          userId = decodedToken.id;
          clients.set(userId, ws);
          console.log(`User ${userId} logged in via WebSocket.`);
          ws.send(
            JSON.stringify({
              type: 'login_success',
              userId: userId,
              role: decodedToken.role,
            })
          );
          break;
        }

        case 'ping':
          ws.send(JSON.stringify({ type: 'pong' }));
          break;

        case 'join_group': {
          if (!userId) {
            ws.send(
              JSON.stringify({
                type: 'group_join_failed',
                message: 'Not logged in.',
              })
            );
            return;
          }
          const { groupId } = data;
          if (currentGroupId) {
            if (groups.has(currentGroupId)) {
              groups.get(currentGroupId)!.delete(userId);
              console.log(`User ${userId} left group ${currentGroupId}.`);
            }
            if (talkLocks.get(currentGroupId) === userId) {
              talkLocks.delete(currentGroupId);
              if (groups.has(currentGroupId)) {
                groups.get(currentGroupId)!.forEach((memberId) => {
                  if (clients.has(memberId)) {
                    clients.get(memberId)!.send(
                      JSON.stringify({
                        type: 'speaker_stopped',
                        speakerId: userId,
                      })
                    );
                  }
                });
              }
            }
          }

          currentGroupId = groupId;
          if (!groups.has(groupId)) {
            groups.set(groupId, new Set());
          }
          groups.get(groupId)!.add(userId);
          console.log(`User ${userId} joined group ${groupId}.`);

          const members = Array.from(groups.get(groupId)!);
          ws.send(
            JSON.stringify({
              type: 'group_joined',
              groupId: groupId,
              members: members,
            })
          );
          groups.get(groupId)!.forEach((memberId) => {
            if (memberId !== userId && clients.has(memberId)) {
              clients.get(memberId)!.send(
                JSON.stringify({ type: 'user_joined_group', userId: userId })
              );
            }
          });
          break;
        }

        case 'leave_group': {
          if (userId && data.groupId && groups.has(data.groupId)) {
            const groupId: string = data.groupId;
            groups.get(groupId)!.delete(userId);
            console.log(`User ${userId} left group ${groupId}.`);

            if (talkLocks.get(groupId) === userId) {
              talkLocks.delete(groupId);
              groups.get(groupId)!.forEach((memberId) => {
                if (clients.has(memberId)) {
                  clients.get(memberId)!.send(
                    JSON.stringify({
                      type: 'speaker_stopped',
                      speakerId: userId,
                    })
                  );
                }
              });
            }

            groups.get(groupId)!.forEach((memberId) => {
              if (clients.has(memberId)) {
                clients.get(memberId)!.send(
                  JSON.stringify({ type: 'user_left_group', userId: userId })
                );
              }
            });

            if (currentGroupId === groupId) {
              currentGroupId = null;
            }
          }
          break;
        }

        case 'request_to_talk':
          if (!userId || !currentGroupId) {
            ws.send(
              JSON.stringify({
                type: 'talk_denied',
                message: 'Not logged in or not in a group.',
              })
            );
            return;
          }
          if (talkLocks.has(currentGroupId)) {
            ws.send(
              JSON.stringify({
                type: 'talk_denied',
                message: `User ${talkLocks.get(currentGroupId)} is already talking.`,
              })
            );
          } else {
            talkLocks.set(currentGroupId, userId);
            ws.send(JSON.stringify({ type: 'permission_to_talk' }));
            console.log(
              `User ${userId} granted permission to talk in group ${currentGroupId}.`
            );
            groups.get(currentGroupId)!.forEach((memberId) => {
              if (memberId !== userId && clients.has(memberId)) {
                clients.get(memberId)!.send(
                  JSON.stringify({
                    type: 'speaker_started',
                    speakerId: userId,
                  })
                );
              }
            });
          }
          break;

        case 'stop_talking':
          if (currentGroupId && talkLocks.get(currentGroupId) === userId) {
            talkLocks.delete(currentGroupId);
            console.log(
              `User ${userId} stopped talking in group ${currentGroupId}.`
            );

            groups.get(currentGroupId)!.forEach((memberId) => {
              if (memberId !== userId && clients.has(memberId)) {
                clients.get(memberId)!.send(
                  JSON.stringify({
                    type: 'speaker_stopped',
                    speakerId: userId,
                  })
                );
              }
            });
          }
          break;

        case 'offer':
        case 'answer':
        case 'candidate':
          if (data.targetId && clients.has(data.targetId)) {
            const targetWs = clients.get(data.targetId)!;
            targetWs.send(JSON.stringify({ ...data, senderId: userId }));
          } else {
            console.log(
              `Target user ${data.targetId} not found or not logged in.`
            );
          }
          break;

        case 'private-call-request':
        case 'private-call-accepted':
        case 'private-call-rejected':
        case 'private-call-hangup':
          if (data.targetId && clients.has(data.targetId)) {
            const targetWs = clients.get(data.targetId)!;
            targetWs.send(JSON.stringify({ ...data, senderId: userId }));
            console.log(
              `Forwarded ${data.type} from ${userId} to ${data.targetId}`
            );

            if (userId) {
              const sessionId = getPrivateSessionId(userId, data.targetId);
              if (privateTalkLocks.has(sessionId)) {
                privateTalkLocks.delete(sessionId);
                console.log(`Cleaned up talk lock for session ${sessionId}`);
              }
            }
          } else {
            console.log(`Target user ${data.targetId} for private call not found.`);
            if (data.type === 'private-call-request') {
              ws.send(
                JSON.stringify({
                  type: 'private-call-rejected',
                  senderId: data.targetId,
                  reason: 'User not online.',
                })
              );
            }
          }
          break;

        case 'private-ptt-start': {
          if (!userId || !data.targetId) return;
          const sessionId = getPrivateSessionId(userId, data.targetId);
          if (privateTalkLocks.has(sessionId)) {
            ws.send(
              JSON.stringify({
                type: 'talk-denied-private',
                message: `User ${privateTalkLocks.get(sessionId)} is talking.`,
              })
            );
          } else {
            privateTalkLocks.set(sessionId, userId);
            ws.send(
              JSON.stringify({
                type: 'permission-to-talk-private',
                partnerId: data.targetId,
              })
            );
            if (clients.has(data.targetId)) {
              clients.get(data.targetId)!.send(
                JSON.stringify({
                  type: 'private-speaker-started',
                  speakerId: userId,
                })
              );
            }
          }
          break;
        }

        case 'private-ptt-stop': {
          if (!userId || !data.targetId) return;
          const sessionId = getPrivateSessionId(userId, data.targetId);
          if (privateTalkLocks.get(sessionId) === userId) {
            privateTalkLocks.delete(sessionId);

            if (clients.has(data.targetId)) {
              clients.get(data.targetId)!.send(
                JSON.stringify({
                  type: 'private-speaker-stopped',
                  speakerId: userId,
                })
              );
            }
          }
          break;
        }

        case 'call_ended':
          if (data.targetId && clients.has(data.targetId)) {
            const targetWs = clients.get(data.targetId)!;
            targetWs.send(
              JSON.stringify({ type: 'call_ended', senderId: userId })
            );
          }
          break;
        default:
          console.log('Unknown message type:', data.type);
      }
    } catch (error) {
      console.error('Error parsing message or handling signaling:', error);
    }
  });

  ws.on('close', () => {
    console.log('Client disconnected');
    if (userId) {
      clients.delete(userId);
      console.log(`User ${userId} logged out.`);

      if (currentGroupId && groups.has(currentGroupId)) {
        groups.get(currentGroupId)!.delete(userId);
        if (talkLocks.get(currentGroupId) === userId) {
          talkLocks.delete(currentGroupId);

          groups.get(currentGroupId)!.forEach((memberId) => {
            if (clients.has(memberId)) {
              clients.get(memberId)!.send(
                JSON.stringify({
                  type: 'speaker_stopped',
                  speakerId: userId,
                })
              );
            }
          });
        }
        groups.get(currentGroupId)!.forEach((memberId) => {
          if (clients.has(memberId)) {
            clients.get(memberId)!.send(
              JSON.stringify({ type: 'user_left_group', userId: userId })
            );
          }
        });
      }
    }
  });

  ws.on('error', (error: Error) => {
    console.error('WebSocket error:', error);
  });
});

const interval = setInterval(() => {
  wss.clients.forEach(function each(ws: WebSocket) {
    const pttWs = ws as PttWebSocket;
    if (pttWs.isAlive === false) return pttWs.terminate();

    pttWs.isAlive = false;
    pttWs.ping();
  });
}, 30000);

wss.on('close', function close() {
  clearInterval(interval);
});

async function startServer(): Promise<void> {
  try {
    await connectDB();
    console.log('Database connection has been established successfully.');

    server.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running on port ${PORT}`);
      console.log(`WebSocket signaling server also running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Unable to connect to the database:', error);
  }
}

startServer();
