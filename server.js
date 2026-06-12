import express from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import path from 'path';
import { fileURLToPath } from 'url';
import os from 'os';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 5000;
const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

// Serve static files from Vite build folder
app.use(express.static(path.join(__dirname, 'dist')));

// Fallback to index.html for SPA routing
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

// Helper to get local network IP address
function getLocalIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const net of interfaces[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return 'localhost';
}

const LOCAL_IP = getLocalIP();

// Server state
const state = {
  robots: {
    A1: { connected: false, ws: null },
    A2: { connected: false, ws: null },
    A3: { connected: false, ws: null },
    A4: { connected: false, ws: null },
    B1: { connected: false, ws: null },
    B2: { connected: false, ws: null },
    B3: { connected: false, ws: null },
    B4: { connected: false, ws: null },
  },
  controllers: {
    A1: { active: false, name: null, ws: null },
    A2: { active: false, name: null, ws: null },
    A3: { active: false, name: null, ws: null },
    A4: { active: false, name: null, ws: null },
    B1: { active: false, name: null, ws: null },
    B2: { active: false, name: null, ws: null },
    B3: { active: false, name: null, ws: null },
    B4: { active: false, name: null, ws: null },
  },
  dashboards: new Set(),
  matchRunning: false,
  teamA: 'Brazil',
  teamB: 'Argentina',
};

// Broadcast state to dashboards and controllers
function broadcastState() {
  const syncMsg = JSON.stringify({
    type: 'sync_state',
    robots: {
      A1: state.robots.A1.connected,
      A2: state.robots.A2.connected,
      A3: state.robots.A3.connected,
      A4: state.robots.A4.connected,
      B1: state.robots.B1.connected,
      B2: state.robots.B2.connected,
      B3: state.robots.B3.connected,
      B4: state.robots.B4.connected,
    },
    controllers: {
      A1: state.controllers.A1.name,
      A2: state.controllers.A2.name,
      A3: state.controllers.A3.name,
      A4: state.controllers.A4.name,
      B1: state.controllers.B1.name,
      B2: state.controllers.B2.name,
      B3: state.controllers.B3.name,
      B4: state.controllers.B4.name,
    },
    matchRunning: state.matchRunning,
    teamA: state.teamA,
    teamB: state.teamB,
    localIp: LOCAL_IP,
    port: PORT,
  });

  // Send to dashboards
  for (const dbWs of state.dashboards) {
    if (dbWs.readyState === WebSocket.OPEN) {
      dbWs.send(syncMsg);
    }
  }

  // Send to active controllers
  for (const key of Object.keys(state.controllers)) {
    const ctrl = state.controllers[key];
    if (ctrl.active && ctrl.ws && ctrl.ws.readyState === WebSocket.OPEN) {
      ctrl.ws.send(syncMsg);
    }
  }
}

wss.on('connection', (ws) => {
  let connectionType = null; // 'dashboard', 'robot', or 'controller'
  let registeredId = null;   // 'A1', 'A2', 'B1', 'B2'

  console.log('New WebSocket connection established.');

  // Send initial sync state to new connection immediately
  const initialSyncMsg = JSON.stringify({
    type: 'sync_state',
    robots: {
      A1: state.robots.A1.connected,
      A2: state.robots.A2.connected,
      A3: state.robots.A3.connected,
      A4: state.robots.A4.connected,
      B1: state.robots.B1.connected,
      B2: state.robots.B2.connected,
      B3: state.robots.B3.connected,
      B4: state.robots.B4.connected,
    },
    controllers: {
      A1: state.controllers.A1.name,
      A2: state.controllers.A2.name,
      A3: state.controllers.A3.name,
      A4: state.controllers.A4.name,
      B1: state.controllers.B1.name,
      B2: state.controllers.B2.name,
      B3: state.controllers.B3.name,
      B4: state.controllers.B4.name,
    },
    matchRunning: state.matchRunning,
    teamA: state.teamA,
    teamB: state.teamB,
    localIp: LOCAL_IP,
    port: PORT,
  });
  ws.send(initialSyncMsg);

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message.toString());

      switch (data.type) {
        case 'set_teams':
          if (connectionType === 'dashboard') {
            state.teamA = data.teamA;
            state.teamB = data.teamB;
            console.log(`Teams updated: A = ${state.teamA}, B = ${state.teamB}`);
            broadcastState();
          }
          break;

        case 'register_dashboard':
          connectionType = 'dashboard';
          state.dashboards.add(ws);
          console.log('Dashboard registered.');
          broadcastState();
          break;

        case 'register_robot':
          connectionType = 'robot';
          registeredId = data.id; // 'A1', 'A2', 'B1', 'B2'
          if (state.robots[registeredId]) {
            state.robots[registeredId].connected = true;
            state.robots[registeredId].ws = ws;
            console.log(`Robot ${registeredId} connected.`);
            broadcastState();
          }
          break;

        case 'register_controller':
          connectionType = 'controller';
          registeredId = data.id; // 'A1', 'A2', 'B1', 'B2'
          if (state.controllers[registeredId]) {
            // Disconnect old controller if exists
            if (state.controllers[registeredId].ws && state.controllers[registeredId].ws !== ws) {
              state.controllers[registeredId].ws.send(JSON.stringify({ type: 'kicked' }));
              state.controllers[registeredId].ws.close();
            }
            state.controllers[registeredId].active = true;
            state.controllers[registeredId].name = data.name || 'Anonymous';
            state.controllers[registeredId].ws = ws;
            console.log(`Controller registered for Robot ${registeredId}: ${data.name}`);
            broadcastState();
            
            // Confirm registration to controller
            ws.send(JSON.stringify({ type: 'registered', id: registeredId, matchRunning: state.matchRunning }));
          }
          break;

        case 'drive':
          // Only allow driving if the match is running
          if (!state.matchRunning) {
            // Send stop command to be safe
            sendStopToRobot(registeredId);
            return;
          }

          if (connectionType === 'controller' && registeredId) {
            // 1. Send simulated drive commands to all dashboards
            const simMsg = JSON.stringify({
              type: 'drive_sim',
              id: registeredId,
              left: data.left,
              right: data.right,
            });
            for (const dbWs of state.dashboards) {
              if (dbWs.readyState === WebSocket.OPEN) {
                dbWs.send(simMsg);
              }
            }

            // 2. If a physical robot is connected, relay commands to it
            const robot = state.robots[registeredId];
            if (robot && robot.connected && robot.ws && robot.ws.readyState === WebSocket.OPEN) {
              robot.ws.send(JSON.stringify({
                type: 'drive',
                left: data.left,
                right: data.right,
              }));
            }
          }
          break;

        case 'set_match_state':
          if (connectionType === 'dashboard') {
            state.matchRunning = !!data.running;
            console.log(`Match state updated: running = ${state.matchRunning}`);
            broadcastState();

            // Notify controllers of match status
            const matchStatusMsg = JSON.stringify({ type: 'match_status', running: state.matchRunning });
            for (const key of Object.keys(state.controllers)) {
              const controller = state.controllers[key];
              if (controller.active && controller.ws && controller.ws.readyState === WebSocket.OPEN) {
                controller.ws.send(matchStatusMsg);
              }
            }

            // If match is stopped/paused, send STOP command to all robots immediately
            if (!state.matchRunning) {
              stopAllRobots();
            }
          }
          break;

        case 'goal_scored':
          // Relays a goal score haptic trigger to the mobile controllers
          if (connectionType === 'dashboard') {
            const hapticMsg = JSON.stringify({ type: 'goal_celebration', team: data.team });
            for (const key of Object.keys(state.controllers)) {
              const controller = state.controllers[key];
              if (controller.active && controller.ws && controller.ws.readyState === WebSocket.OPEN) {
                controller.ws.send(hapticMsg);
              }
            }
          }
          break;

        case 'release_controller':
          if (connectionType === 'controller' && registeredId) {
            console.log(`Controller released Robot ${registeredId}`);
            if (state.controllers[registeredId]) {
              state.controllers[registeredId].active = false;
              state.controllers[registeredId].name = null;
              state.controllers[registeredId].ws = null;
            }
            broadcastState();
            ws.send(JSON.stringify({ type: 'released' }));
          }
          break;

        default:
          console.log('Unknown message type received:', data.type);
      }
    } catch (e) {
      console.error('Error processing message:', e);
    }
  });

  ws.on('close', () => {
    if (connectionType === 'dashboard') {
      state.dashboards.delete(ws);
      console.log('Dashboard disconnected.');
    } else if (connectionType === 'robot' && registeredId) {
      if (state.robots[registeredId]) {
        state.robots[registeredId].connected = false;
        state.robots[registeredId].ws = null;
        console.log(`Robot ${registeredId} disconnected.`);
        broadcastState();
      }
    } else if (connectionType === 'controller' && registeredId) {
      const ctrl = state.controllers[registeredId];
      if (ctrl && ctrl.ws === ws) {
        ctrl.active = false;
        ctrl.name = null;
        ctrl.ws = null;
        console.log(`Controller for Robot ${registeredId} disconnected.`);
        broadcastState();
      }
    }
  });
});

// Helper to send STOP command to a specific robot
function sendStopToRobot(id) {
  const robot = state.robots[id];
  if (robot && robot.connected && robot.ws && robot.ws.readyState === WebSocket.OPEN) {
    robot.ws.send(JSON.stringify({ type: 'drive', left: 0, right: 0 }));
  }
}

// Helper to send STOP command to all robots
function stopAllRobots() {
  for (const key of Object.keys(state.robots)) {
    sendStopToRobot(key);
  }
}

server.listen(PORT, () => {
  console.log(`===============================================`);
  console.log(`⚽ World Cup Robocar Server Running Offline!`);
  console.log(`👉 Access Dashboard: http://${LOCAL_IP}:${PORT}`);
  console.log(`👉 Access Controller: http://${LOCAL_IP}:${PORT}/`);
  console.log(`===============================================`);
});
