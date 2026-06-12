import { useState, useEffect, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import confetti from 'canvas-confetti';
import { Play, Pause, RotateCcw, Monitor, Cpu, Volume2, VolumeX, Code } from 'lucide-react';
import { Joystick } from './components/Joystick';
import './App.css';

// ============================================================================
// Sound Synthesizer (Offline-capable Web Audio API)
// ============================================================================
class WebAudioSynthesizer {
  private ctx: AudioContext | null = null;
  public enabled = true;
  private whistleAudio: HTMLAudioElement | null = null;
  private applauseAudio: HTMLAudioElement | null = null;

  private init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    if (!this.whistleAudio) {
      this.whistleAudio = new Audio('/whistle.mp3');
      this.whistleAudio.preload = 'auto';
    }
    if (!this.applauseAudio) {
      this.applauseAudio = new Audio('/applause.mp3');
      this.applauseAudio.preload = 'auto';
    }
  }

  public playWhistle() {
    if (!this.enabled) return;
    this.init();
    if (this.whistleAudio) {
      this.whistleAudio.currentTime = 0;
      this.whistleAudio.play().catch(e => console.error("Error playing whistle MP3:", e));
    }
  }

  public playGoalHorn() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    
    // Rich multi-tone stadium horn
    const tones = [125, 150, 185, 250];
    tones.forEach((freq) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.connect(gain);
      gain.connect(this.ctx!.destination);
      
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.05);
      gain.gain.linearRampToValueAtTime(0.15, now + 1.8);
      gain.gain.linearRampToValueAtTime(0, now + 2.2);
      
      osc.start(now);
      osc.stop(now + 2.2);
    });
  }

  public playCrowdCheer() {
    if (!this.enabled) return;
    this.init();
    if (this.applauseAudio) {
      this.applauseAudio.currentTime = 0;
      this.applauseAudio.play().catch(e => {
        console.error("Error playing applause MP3:", e);
        this.playSyntheticCrowdCheer();
      });
    } else {
      this.playSyntheticCrowdCheer();
    }
  }

  private playSyntheticCrowdCheer() {
    if (!this.ctx) return;
    // Synthesize stadium crowd noise using white noise buffer + low-pass filter
    const bufferSize = this.ctx.sampleRate * 2.5; // 2.5 seconds
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    
    const noiseSource = this.ctx.createBufferSource();
    noiseSource.buffer = buffer;
    
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(750, this.ctx.currentTime);
    
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.4, now + 0.4);
    gain.gain.linearRampToValueAtTime(0.3, now + 1.8);
    gain.gain.linearRampToValueAtTime(0, now + 2.5);
    
    noiseSource.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    
    noiseSource.start(now);
    noiseSource.stop(now + 2.5);
  }

  public playTick() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, this.ctx.currentTime);

    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.15, now + 0.01);
    gain.gain.linearRampToValueAtTime(0, now + 0.08);

    osc.start(now);
    osc.stop(now + 0.08);
  }
}

const sounds = new WebAudioSynthesizer();

// ============================================================================
// 16 Predefined World Cup Teams
// ============================================================================
export interface TeamTemplate {
  name: string;
  color: string;      // Primary jersey color (Hex)
  accentColor: string;// Secondary / border color (Hex)
  textColor: string;  // Text color on the button/header (Hex)
}

export const TEAMS_LIST: TeamTemplate[] = [
  { name: 'Brazil', color: '#FFDF00', accentColor: '#009B3A', textColor: '#000000' }, // Yellow & Green
  { name: 'Argentina', color: '#74ACDF', accentColor: '#FFFFFF', textColor: '#000000' }, // Light Blue & White
  { name: 'France', color: '#002395', accentColor: '#ED2939', textColor: '#FFFFFF' }, // Blue & Red
  { name: 'Germany', color: '#111111', accentColor: '#FFD700', textColor: '#FFFFFF' }, // Black & Gold
  { name: 'Spain', color: '#C60B1E', accentColor: '#FFC400', textColor: '#FFFFFF' }, // Red & Yellow
  { name: 'England', color: '#FFFFFF', accentColor: '#CF142B', textColor: '#000000' }, // White & Red
  { name: 'Portugal', color: '#C20B2E', accentColor: '#046A38', textColor: '#FFFFFF' }, // Red & Green
  { name: 'Italy', color: '#0066BC', accentColor: '#FFFFFF', textColor: '#FFFFFF' }, // Azure & White
  { name: 'Croatia', color: '#FF0000', accentColor: '#FFFFFF', textColor: '#FFFFFF' }, // Red & White
  { name: 'Morocco', color: '#117A65', accentColor: '#C1272D', textColor: '#FFFFFF' }, // Green & Red
  { name: 'Japan', color: '#000080', accentColor: '#FFFFFF', textColor: '#FFFFFF' }, // Navy & White
  { name: 'USA', color: '#002868', accentColor: '#BF0A30', textColor: '#FFFFFF' }, // Navy & Red
  { name: 'Mexico', color: '#006847', accentColor: '#C8102E', textColor: '#FFFFFF' }, // Green & Red
  { name: 'Uruguay', color: '#0081C6', accentColor: '#FFFFFF', textColor: '#FFFFFF' }, // Sky Blue & White
  { name: 'Belgium', color: '#E30A17', accentColor: '#FFD300', textColor: '#FFFFFF' }, // Red & Yellow
  { name: 'Senegal', color: '#00853F', accentColor: '#FDEF42', textColor: '#FFFFFF' }, // Green & Yellow
];

export const getTeamDetails = (name: string) => {
  return TEAMS_LIST.find(t => t.name.toLowerCase() === name.toLowerCase()) || TEAMS_LIST[0];
};

// ============================================================================
// Types
// ============================================================================
type RobotId = 'A1' | 'A2' | 'A3' | 'A4' | 'B1' | 'B2' | 'B3' | 'B4';
type RobotMode = 'sim' | 'hw';

interface ServerSyncState {
  robots: Record<RobotId, boolean>;
  controllers: Record<RobotId, string | null>;
  matchRunning: boolean;
  teamA: string;
  teamB: string;
  localIp: string;
  port: number;
}

// 2D Physics Entities
interface BallState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

interface CarState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  theta: number;
  radius: number;
  left: number;  // input speed -255 to 255
  right: number; // input speed -255 to 255
}

export default function App() {
  const [view, setView] = useState<'dashboard' | 'controller'>('dashboard');
  const [soundOn, setSoundOn] = useState(true);

  // Sync state from node backend
  const [syncState, setSyncState] = useState<ServerSyncState>({
    robots: { A1: false, A2: false, A3: false, A4: false, B1: false, B2: false, B3: false, B4: false },
    controllers: { A1: null, A2: null, A3: null, A4: null, B1: null, B2: null, B3: null, B4: null },
    matchRunning: false,
    teamA: 'Brazil',
    teamB: 'Argentina',
    localIp: 'localhost',
    port: 5000,
  });

  // Mode configuration per car (Simulated vs Physical Hardware)
  // Default all 8 cars to Simulation mode as requested
  const [robotModes, setRobotModes] = useState<Record<RobotId, RobotMode>>({
    A1: 'sim',
    A2: 'sim',
    A3: 'sim',
    A4: 'sim',
    B1: 'sim',
    B2: 'sim',
    B3: 'sim',
    B4: 'sim',
  });

  // Game Score & Timer State
  const [scoreA, setScoreA] = useState(0);
  const [scoreB, setScoreB] = useState(0);
  const [timeLeft, setTimeLeft] = useState(180); // 3 minutes in seconds
  const [timerRunning, setTimerRunning] = useState(false);
  const [goalScoredOverlay, setGoalScoredOverlay] = useState<string | null>(null);
  const [showCodeModal, setShowCodeModal] = useState(false);

  // Mobile Controller State
  const [playerName, setPlayerName] = useState('');
  const [claimedCar, setClaimedCar] = useState<RobotId | null>(null);
  const [isMobileRegistered, setIsMobileRegistered] = useState(false);

  // Refs for canvas physics
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const isGoalScoredRef = useRef(false);

  // Physics constants
  const fieldWidth = 800;
  const fieldHeight = 480;
  const goalWidth = 120;
  const goalDepth = 30;

  const physicsState = useRef<{
    ball: BallState;
    cars: Record<RobotId, CarState>;
  }>({
    ball: { x: fieldWidth / 2, y: fieldHeight / 2, vx: 0, vy: 0, radius: 14 },
    cars: {
      A1: { x: 80, y: 100, vx: 0, vy: 0, theta: 0, radius: 24, left: 0, right: 0 },
      A2: { x: 180, y: 170, vx: 0, vy: 0, theta: 0, radius: 24, left: 0, right: 0 },
      A3: { x: 180, y: 310, vx: 0, vy: 0, theta: 0, radius: 24, left: 0, right: 0 },
      A4: { x: 80, y: 380, vx: 0, vy: 0, theta: 0, radius: 24, left: 0, right: 0 },
      B1: { x: fieldWidth - 80, y: 100, vx: 0, vy: 0, theta: Math.PI, radius: 24, left: 0, right: 0 },
      B2: { x: fieldWidth - 180, y: 170, vx: 0, vy: 0, theta: Math.PI, radius: 24, left: 0, right: 0 },
      B3: { x: fieldWidth - 180, y: 310, vx: 0, vy: 0, theta: Math.PI, radius: 24, left: 0, right: 0 },
      B4: { x: fieldWidth - 80, y: 380, vx: 0, vy: 0, theta: Math.PI, radius: 24, left: 0, right: 0 },
    },
  });

  // Determine path / view
  useEffect(() => {
    if (window.location.pathname.includes('/controller') || window.innerWidth < 768) {
      setView('controller');
    } else {
      setView('dashboard');
    }
  }, []);

  // Update sound engine toggle
  useEffect(() => {
    sounds.enabled = soundOn;
  }, [soundOn]);

  // Connect to the WebSocket Hub
  useEffect(() => {
    const wsPort = window.location.port === '5173' ? '5000' : window.location.port || '5000';
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${window.location.hostname}:${wsPort}`;
    
    console.log(`Connecting to WS Hub at: ${wsUrl}`);
    const ws = new WebSocket(wsUrl);
    socketRef.current = ws;

    ws.onopen = () => {
      console.log('Connected to WS server.');
      if (view === 'dashboard') {
        ws.send(JSON.stringify({ type: 'register_dashboard' }));
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'sync_state') {
          setSyncState(msg);
          // Sync timer status from backend if applicable
          setTimerRunning(msg.matchRunning);
        } else if (msg.type === 'drive_sim') {
          // Update physics values for simulated motion on big screen
          const carId = msg.id as RobotId;
          const car = physicsState.current.cars[carId];
          if (car) {
            car.left = msg.left;
            car.right = msg.right;
          }
        } else if (msg.type === 'registered') {
          setIsMobileRegistered(true);
          setTimerRunning(msg.matchRunning);
        } else if (msg.type === 'released') {
          setIsMobileRegistered(false);
          setClaimedCar(null);
        } else if (msg.type === 'kicked') {
          setIsMobileRegistered(false);
          setClaimedCar(null);
          alert('You have been disconnected. Another device took control of this car.');
        } else if (msg.type === 'goal_celebration') {
          // Play haptics on player's phone when goal is scored
          if (navigator.vibrate) {
            navigator.vibrate([100, 50, 100, 50, 300]);
          }
        } else if (msg.type === 'match_status') {
          setTimerRunning(msg.running);
        }
      } catch (e) {
        console.error(e);
      }
    };

    ws.onclose = () => {
      console.log('Disconnected from WS Hub. Reconnecting in 3s...');
      setTimeout(() => {
        // Simple reconnect logic
        setView(prev => prev);
      }, 3000);
    };

    return () => {
      ws.close();
    };
  }, [view]);

  // Match clock logic (runs only on dashboard)
  useEffect(() => {
    if (view !== 'dashboard') return;
    let interval: any = null;

    if (timerRunning && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            // End match
            setTimerRunning(false);
            if (socketRef.current) {
              socketRef.current.send(JSON.stringify({ type: 'set_match_state', running: false }));
            }
            sounds.playWhistle(); // final whistle
            return 0;
          }
          // Tick sound in last 10 seconds
          if (prev <= 11) {
            sounds.playTick();
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [timerRunning, timeLeft, view]);

  // Reset ball & cars positions to starting grid
  const resetEntities = () => {
    const state = physicsState.current;
    state.ball = { x: fieldWidth / 2, y: fieldHeight / 2, vx: 0, vy: 0, radius: 14 };
    state.cars = {
      A1: { x: 80, y: 100, vx: 0, vy: 0, theta: 0, radius: 24, left: 0, right: 0 },
      A2: { x: 180, y: 170, vx: 0, vy: 0, theta: 0, radius: 24, left: 0, right: 0 },
      A3: { x: 180, y: 310, vx: 0, vy: 0, theta: 0, radius: 24, left: 0, right: 0 },
      A4: { x: 80, y: 380, vx: 0, vy: 0, theta: 0, radius: 24, left: 0, right: 0 },
      B1: { x: fieldWidth - 80, y: 100, vx: 0, vy: 0, theta: Math.PI, radius: 24, left: 0, right: 0 },
      B2: { x: fieldWidth - 180, y: 170, vx: 0, vy: 0, theta: Math.PI, radius: 24, left: 0, right: 0 },
      B3: { x: fieldWidth - 180, y: 310, vx: 0, vy: 0, theta: Math.PI, radius: 24, left: 0, right: 0 },
      B4: { x: fieldWidth - 80, y: 380, vx: 0, vy: 0, theta: Math.PI, radius: 24, left: 0, right: 0 },
    };
  };

  // Trigger goal scored events
  const handleGoalScored = (team: 'A' | 'B') => {
    if (isGoalScoredRef.current) return;
    isGoalScoredRef.current = true;

    if (team === 'A') {
      setScoreA(prev => prev + 1);
      setGoalScoredOverlay('TEAM A SCORES!');
    } else {
      setScoreB(prev => prev + 1);
      setGoalScoredOverlay('TEAM B SCORES!');
    }

    sounds.playGoalHorn();
    sounds.playCrowdCheer();

    // Trigger full screen confetti
    confetti({
      particleCount: 150,
      spread: 80,
      origin: { y: 0.6 }
    });

    // Notify backend to trigger haptics
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type: 'goal_scored', team }));
    }

    // Reset pitch after 3 seconds
    setTimeout(() => {
      setGoalScoredOverlay(null);
      resetEntities();
      isGoalScoredRef.current = false;
    }, 3000);
  };

  // Keyboard driving simulation for local testing on laptop
  useEffect(() => {
    if (view !== 'dashboard') return;

    const keys: Record<string, boolean> = {};

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        toggleMatch();
        return;
      }
      keys[e.key] = true;
      processKeyboardDrive();
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keys[e.key] = false;
      processKeyboardDrive();
    };

    const processKeyboardDrive = () => {
      if (!timerRunning) return;
      const state = physicsState.current;

      // Keyboard mapping Car A1: WASD
      let leftA1 = 0, rightA1 = 0;
      if (keys['w'] || keys['W']) { leftA1 = 180; rightA1 = 180; }
      else if (keys['s'] || keys['S']) { leftA1 = -180; rightA1 = -180; }
      if (keys['a'] || keys['A']) { leftA1 = -100; rightA1 = 180; }
      else if (keys['d'] || keys['D']) { leftA1 = 180; rightA1 = -100; }
      
      // Only drive keyboard if not controlled by mobile (allows override)
      if (!syncState.controllers.A1 && robotModes.A1 === 'sim') {
        state.cars.A1.left = leftA1;
        state.cars.A1.right = rightA1;
      }

      // Keyboard mapping Car B1: Arrow keys
      let leftB1 = 0, rightB1 = 0;
      if (keys['ArrowUp']) { leftB1 = 180; rightB1 = 180; }
      else if (keys['ArrowDown']) { leftB1 = -180; rightB1 = -180; }
      if (keys['ArrowLeft']) { leftB1 = -100; rightB1 = 180; }
      else if (keys['ArrowRight']) { leftB1 = 180; rightB1 = -100; }

      if (!syncState.controllers.B1 && robotModes.B1 === 'sim') {
        state.cars.B1.left = leftB1;
        state.cars.B1.right = rightB1;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [timerRunning, syncState, robotModes, view]);

  // Main 2D physics loop (renders canvas and calculates collisions)
  useEffect(() => {
    if (view !== 'dashboard' || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animFrameId: number;

    const updatePhysics = () => {
      if (!timerRunning || isGoalScoredRef.current) {
        // Draw frame without moving physics
        drawCanvas(ctx);
        animFrameId = requestAnimationFrame(updatePhysics);
        return;
      }

      const state = physicsState.current;
      const { ball, cars } = state;

      // 1. Update Cars movement
      (Object.keys(cars) as RobotId[]).forEach((id) => {
        const car = cars[id];
        
        // Calculate speed & steering based on left/right wheel speeds
        // Normalize speed from 0-255 scale
        const leftSpeed = car.left / 255;
        const rightSpeed = car.right / 255;

        // Friction/Damping (Tighter damping for better control)
        car.vx *= 0.84;
        car.vy *= 0.84;

        // Convert differential inputs back to screen-relative joyX and joyY
        const joyY = (leftSpeed + rightSpeed) / 2; // Forward/backward
        const joyX = (leftSpeed - rightSpeed) / 2; // Left/right

        // Speed multiplier reduced for more precise driving (0.9 instead of 2.8)
        const speedMultiplier = 0.9; 

        car.vx += joyX * speedMultiplier;
        car.vy -= joyY * speedMultiplier; // Inverted Y (canvas Y increases downwards)

        // Point car heading towards its velocity vector
        const currentSpeed = Math.sqrt(car.vx * car.vx + car.vy * car.vy);
        if (currentSpeed > 0.12) {
          car.theta = Math.atan2(car.vy, car.vx);
        }

        car.x += car.vx;
        car.y += car.vy;

        // --- CORNER BOUNCE FOR CARS ---
        const carCornerSize = 45;
        if (car.x + car.y < carCornerSize + car.radius) {
          const dist = car.x + car.y;
          const overlap = (carCornerSize + car.radius) - dist;
          car.x += overlap * 0.5;
          car.y += overlap * 0.5;
          car.vx = 0; car.vy = 0;
        }
        if ((fieldWidth - car.x) + car.y < carCornerSize + car.radius) {
          const dist = (fieldWidth - car.x) + car.y;
          const overlap = (carCornerSize + car.radius) - dist;
          car.x -= overlap * 0.5;
          car.y += overlap * 0.5;
          car.vx = 0; car.vy = 0;
        }
        if (car.x + (fieldHeight - car.y) < carCornerSize + car.radius) {
          const dist = car.x + (fieldHeight - car.y);
          const overlap = (carCornerSize + car.radius) - dist;
          car.x += overlap * 0.5;
          car.y -= overlap * 0.5;
          car.vx = 0; car.vy = 0;
        }
        if ((fieldWidth - car.x) + (fieldHeight - car.y) < carCornerSize + car.radius) {
          const dist = (fieldWidth - car.x) + (fieldHeight - car.y);
          const overlap = (carCornerSize + car.radius) - dist;
          car.x -= overlap * 0.5;
          car.y -= overlap * 0.5;
          car.vx = 0; car.vy = 0;
        }

        // Keep car inside pitch boundaries
        car.x = Math.max(car.radius, Math.min(fieldWidth - car.radius, car.x));
        car.y = Math.max(car.radius, Math.min(fieldHeight - car.radius, car.y));
      });

      // 2. Update Ball movement
      ball.vx *= 0.988; // grass friction (damping)
      ball.vy *= 0.988;

      ball.x += ball.vx;
      ball.y += ball.vy;

      // --- CORNER BOUNCE FOR BALL ---
      const cornerSize = 45;
      const restitution = 0.7; // bounce coefficient
      
      // Top-Left corner: x + y < cornerSize
      if (ball.x + ball.y < cornerSize + ball.radius) {
        const dist = ball.x + ball.y;
        const overlap = (cornerSize + ball.radius) - dist;
        ball.x += overlap * 0.5;
        ball.y += overlap * 0.5;
        const dot = ball.vx * 0.707 + ball.vy * 0.707;
        if (dot < 0) {
          ball.vx -= 2 * dot * 0.707 * restitution;
          ball.vy -= 2 * dot * 0.707 * restitution;
        }
      }
      
      // Top-Right corner: (fieldWidth - x) + y < cornerSize
      if ((fieldWidth - ball.x) + ball.y < cornerSize + ball.radius) {
        const dist = (fieldWidth - ball.x) + ball.y;
        const overlap = (cornerSize + ball.radius) - dist;
        ball.x -= overlap * 0.5;
        ball.y += overlap * 0.5;
        const dot = -ball.vx * 0.707 + ball.vy * 0.707;
        if (dot < 0) {
          ball.vx += 2 * dot * 0.707 * restitution;
          ball.vy -= 2 * dot * 0.707 * restitution;
        }
      }
      
      // Bottom-Left corner: x + (fieldHeight - y) < cornerSize
      if (ball.x + (fieldHeight - ball.y) < cornerSize + ball.radius) {
        const dist = ball.x + (fieldHeight - ball.y);
        const overlap = (cornerSize + ball.radius) - dist;
        ball.x += overlap * 0.5;
        ball.y -= overlap * 0.5;
        const dot = ball.vx * 0.707 - ball.vy * 0.707;
        if (dot < 0) {
          ball.vx -= 2 * dot * 0.707 * restitution;
          ball.vy -= 2 * dot * 0.707 * restitution;
        }
      }
      
      // Bottom-Right corner: (fieldWidth - x) + (fieldHeight - y) < cornerSize
      if ((fieldWidth - ball.x) + (fieldHeight - ball.y) < cornerSize + ball.radius) {
        const dist = (fieldWidth - ball.x) + (fieldHeight - ball.y);
        const overlap = (cornerSize + ball.radius) - dist;
        ball.x -= overlap * 0.5;
        ball.y -= overlap * 0.5;
        const dot = -ball.vx * 0.707 - ball.vy * 0.707;
        if (dot < 0) {
          ball.vx += 2 * dot * 0.707 * restitution;
          ball.vy -= 2 * dot * 0.707 * restitution;
        }
      }

      // Goal dimensions vertical bounds
      const goalTop = fieldHeight / 2 - goalWidth / 2;
      const goalBottom = fieldHeight / 2 + goalWidth / 2;

      // 3. Ball boundary collisions & goal check
      // Left Goal check
      if (ball.x - ball.radius <= 0) {
        if (ball.y >= goalTop && ball.y <= goalBottom) {
          if (ball.x < -goalDepth + ball.radius) {
            handleGoalScored('B'); // Team B scores in Team A's goal (Left side)
          }
        } else {
          ball.x = ball.radius;
          ball.vx = -ball.vx * 0.6; // bounce
        }
      }

      // Right Goal check
      if (ball.x + ball.radius >= fieldWidth) {
        if (ball.y >= goalTop && ball.y <= goalBottom) {
          if (ball.x > fieldWidth + goalDepth - ball.radius) {
            handleGoalScored('A'); // Team A scores in Team B's goal (Right side)
          }
        } else {
          ball.x = fieldWidth - ball.radius;
          ball.vx = -ball.vx * 0.6; // bounce
        }
      }

      // Top & Bottom boundary collision for ball
      if (ball.y - ball.radius <= 0) {
        ball.y = ball.radius;
        ball.vy = -ball.vy * 0.7;
      }
      if (ball.y + ball.radius >= fieldHeight) {
        ball.y = fieldHeight - ball.radius;
        ball.vy = -ball.vy * 0.7;
      }

      // 4. Resolve Car-to-Car collisions
      const carIds = Object.keys(cars) as RobotId[];
      for (let i = 0; i < carIds.length; i++) {
        for (let j = i + 1; j < carIds.length; j++) {
          const car1 = cars[carIds[i]];
          const car2 = cars[carIds[j]];

          const dx = car2.x - car1.x;
          const dy = car2.y - car1.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const minDist = car1.radius + car2.radius;

          if (dist < minDist) {
            const overlap = minDist - dist;
            const nx = dx / (dist || 1);
            const ny = dy / (dist || 1);

            // Separate cars
            car1.x -= nx * overlap * 0.5;
            car1.y -= ny * overlap * 0.5;
            car2.x += nx * overlap * 0.5;
            car2.y += ny * overlap * 0.5;

            // Simple bounce physics
            const kx = car1.vx - car2.vx;
            const ky = car1.vy - car2.vy;
            const p = 2 * (nx * kx + ny * ky) / 2; // relative momentum

            car1.vx -= p * nx * 0.8;
            car1.vy -= p * ny * 0.8;
            car2.vx += p * nx * 0.8;
            car2.vy += p * ny * 0.8;
          }
        }
      }

      // 5. Resolve Car-to-Ball collisions
      carIds.forEach((id) => {
        const car = cars[id];
        const dx = ball.x - car.x;
        const dy = ball.y - car.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const minDist = car.radius + ball.radius;

        if (dist < minDist) {
          const overlap = minDist - dist;
          const nx = dx / (dist || 1);
          const ny = dy / (dist || 1);

          // Push ball out of car
          ball.x += nx * overlap;
          ball.y += ny * overlap;

          // Transfer impulse from car to ball
          const relVx = ball.vx - car.vx;
          const relVy = ball.vy - car.vy;
          const speed = relVx * nx + relVy * ny;

          if (speed < 0) {
            // Apply bounce coefficient + extra kick force based on car velocity
            const impulse = -speed * 1.3 + Math.sqrt(car.vx * car.vx + car.vy * car.vy) * 0.8;
            ball.vx += nx * impulse;
            ball.vy += ny * impulse;
          }
        }
      });

      drawCanvas(ctx);
      animFrameId = requestAnimationFrame(updatePhysics);
    };

    const drawCanvas = (ctx: CanvasRenderingContext2D) => {
      // Clear canvas
      ctx.fillStyle = '#1B3B2B'; // Soccer field base green
      ctx.fillRect(0, 0, fieldWidth, fieldHeight);

      // Draw grass texture stripes
      ctx.fillStyle = '#1E412F';
      const stripeWidth = fieldWidth / 15;
      for (let i = 0; i < 15; i += 2) {
        ctx.fillRect(i * stripeWidth, 0, stripeWidth, fieldHeight);
      }

      // Field markings
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 3;

      // Outer boundary line (with chamfered diagonal corners)
      const cornerMarkSize = 45;
      ctx.beginPath();
      ctx.moveTo(cornerMarkSize, 0);
      ctx.lineTo(fieldWidth - cornerMarkSize, 0);
      ctx.lineTo(fieldWidth, cornerMarkSize);
      ctx.lineTo(fieldWidth, fieldHeight - cornerMarkSize);
      ctx.lineTo(fieldWidth - cornerMarkSize, fieldHeight);
      ctx.lineTo(cornerMarkSize, fieldHeight);
      ctx.lineTo(0, fieldHeight - cornerMarkSize);
      ctx.lineTo(0, cornerMarkSize);
      ctx.closePath();
      ctx.stroke();

      // Half-way line
      ctx.beginPath();
      ctx.moveTo(fieldWidth / 2, 0);
      ctx.lineTo(fieldWidth / 2, fieldHeight);
      ctx.stroke();

      // Center Circle
      ctx.beginPath();
      ctx.arc(fieldWidth / 2, fieldHeight / 2, 70, 0, Math.PI * 2);
      ctx.stroke();

      // Center Spot
      ctx.beginPath();
      ctx.arc(fieldWidth / 2, fieldHeight / 2, 5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fill();

      // Goal Boxes
      const goalTop = fieldHeight / 2 - goalWidth / 2;
      const boxWidth = 90;
      const boxHeight = 220;

      // Left Box
      ctx.strokeRect(0, fieldHeight / 2 - boxHeight / 2, boxWidth, boxHeight);
      // Right Box
      ctx.strokeRect(fieldWidth - boxWidth, fieldHeight / 2 - boxHeight / 2, boxWidth, boxHeight);

      // Goal Posts (recessed behind boundary lines)
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4;
      // Left Goal Net Outline
      ctx.strokeRect(-goalDepth, goalTop, goalDepth, goalWidth);
      // Right Goal Net Outline
      ctx.strokeRect(fieldWidth, goalTop, goalDepth, goalWidth);

      const state = physicsState.current;

      // Draw Cars
      (Object.keys(state.cars) as RobotId[]).forEach((id) => {
        const car = state.cars[id];
        const isTeamA = id.startsWith('A');
        
        ctx.save();
        ctx.translate(car.x, car.y);
        ctx.rotate(car.theta);

        // Shadow
        ctx.shadowBlur = 8;
        ctx.shadowColor = 'black';
        ctx.shadowOffsetY = 4;

        // Draw car chassis
        const teamInfo = getTeamDetails(isTeamA ? syncState.teamA : syncState.teamB);
        ctx.beginPath();
        ctx.arc(0, 0, car.radius, 0, Math.PI * 2);
        ctx.fillStyle = teamInfo.color;
        ctx.fill();
        ctx.strokeStyle = teamInfo.accentColor;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.shadowBlur = 0; // reset shadow

        // Wheels
        ctx.fillStyle = '#111111';
        ctx.fillRect(-18, -26, 10, 8); // front left
        ctx.fillRect(8, -26, 10, 8);  // front right
        ctx.fillRect(-18, 18, 10, 8);  // rear left
        ctx.fillRect(8, 18, 10, 8);   // rear right

        // Heading Indicator pointer (front of car)
        ctx.fillStyle = teamInfo.accentColor;
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(6, -6);
        ctx.lineTo(6, 6);
        ctx.closePath();
        ctx.fill();

        // Connected text / Driver name inside
        ctx.restore();

        // Print text on top of car
        ctx.fillStyle = teamInfo.textColor;
        ctx.font = 'bold 11px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(id, car.x, car.y - 4);

        // Draw controller overlay (little player name tag)
        const driverName = syncState.controllers[id];
        ctx.font = '10px Inter, sans-serif';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.fillText(
          driverName ? driverName : (robotModes[id] === 'sim' ? 'SIM' : 'HW'),
          car.x,
          car.y + 11
        );
      });

      // Draw Ball
      const { ball } = state;
      ctx.save();
      ctx.translate(ball.x, ball.y);

      // Ball Shadow
      ctx.shadowBlur = 6;
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowOffsetY = 3;

      ctx.beginPath();
      ctx.arc(0, 0, ball.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Draw soccer panels (simple cross markings)
      ctx.strokeStyle = '#333333';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      // Center circle panel
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      // Radiating panels
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 3) {
        ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5);
        ctx.lineTo(Math.cos(a) * ball.radius, Math.sin(a) * ball.radius);
      }
      ctx.stroke();

      ctx.restore();
    };

    updatePhysics();

    return () => {
      cancelAnimationFrame(animFrameId);
    };
  }, [timerRunning, goalScoredOverlay, view, syncState, robotModes]);

  // Dashboard Toggle Match state
  const toggleMatch = () => {
    const nextState = !timerRunning;
    setTimerRunning(nextState);
    sounds.playWhistle();

    if (nextState) {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch((err) => {
          console.error("Error attempting to enable fullscreen:", err);
        });
      }
    }

    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({
        type: 'set_match_state',
        running: nextState,
      }));
    }
  };

  // Dashboard Reset Match state
  const resetMatch = () => {
    setScoreA(0);
    setScoreB(0);
    setTimeLeft(180);
    setTimerRunning(false);
    isGoalScoredRef.current = false;
    setGoalScoredOverlay(null);
    sounds.playWhistle();

    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({
        type: 'set_match_state',
        running: false,
      }));
    }
    resetEntities();
  };

  const changeTeam = (side: 'A' | 'B', name: string) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({
        type: 'set_teams',
        teamA: side === 'A' ? name : syncState.teamA,
        teamB: side === 'B' ? name : syncState.teamB,
      }));
    }
  };

  // Toggle hardware vs simulation mode for a car
  const toggleCarMode = (id: RobotId) => {
    setRobotModes(prev => {
      const next = { ...prev, [id]: prev[id] === 'sim' ? 'hw' : 'sim' as RobotMode };
      // Stop motor immediately if switching to sim
      if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
        socketRef.current.send(JSON.stringify({ type: 'drive', left: 0, right: 0 }));
      }
      return next;
    });
  };

  // ============================================================================
  // Mobile Controller Operations
  // ============================================================================
  const claimRobot = (id: RobotId) => {
    if (!playerName.trim()) {
      alert('Please enter your name first.');
      return;
    }
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({
        type: 'register_controller',
        id,
        name: playerName.trim(),
      }));
      setClaimedCar(id);
    }
  };

  const releaseRobot = () => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({
        type: 'release_controller'
      }));
    }
  };

  const handleJoystickMove = (speeds: { left: number; right: number }) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({
        type: 'drive',
        left: speeds.left,
        right: speeds.right,
      }));
    }
  };

  // ============================================================================
  // Render Dashboard View
  // ============================================================================
  const renderDashboard = () => {
    const qrUrl = `${window.location.protocol}//${syncState.localIp}:${syncState.port}/controller`;

    const formatTime = (seconds: number) => {
      const m = Math.floor(seconds / 60);
      const s = seconds % 60;
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    };

    return (
      <div className="dashboard-container">
        {/* Scoreboard */}
        <header className="scoreboard-panel">
          <div className="team-side team-a">
            {timerRunning ? (
              <h2 style={{ color: getTeamDetails(syncState.teamA).color }}>{syncState.teamA.toUpperCase()}</h2>
            ) : (
              <select
                value={syncState.teamA}
                onChange={(e) => changeTeam('A', e.target.value)}
                className="team-select-dropdown color-team-a"
                style={{
                  backgroundColor: getTeamDetails(syncState.teamA).color,
                  color: getTeamDetails(syncState.teamA).textColor,
                  borderColor: getTeamDetails(syncState.teamA).accentColor
                }}
              >
                {TEAMS_LIST.map(t => <option key={t.name} value={t.name}>{t.name.toUpperCase()}</option>)}
              </select>
            )}
            <div className="color-badge" style={{ backgroundColor: getTeamDetails(syncState.teamA).color, boxShadow: `0 0 15px ${getTeamDetails(syncState.teamA).color}` }} />
            <div className="goal-adjust">
              <button onClick={() => setScoreA(p => Math.max(0, p - 1))}>-</button>
              <button onClick={() => handleGoalScored('A')}>+</button>
            </div>
          </div>

          <div className="score-display">
            <span className="digits">{scoreA}</span>
            <div className="match-timer-box">
              <div className="timer-clock">{formatTime(timeLeft)}</div>
              <span className="timer-label">3 MIN MATCH</span>
            </div>
            <span className="digits">{scoreB}</span>
          </div>

          <div className="team-side team-b">
            <div className="goal-adjust">
              <button onClick={() => setScoreB(p => Math.max(0, p - 1))}>-</button>
              <button onClick={() => handleGoalScored('B')}>+</button>
            </div>
            <div className="color-badge" style={{ backgroundColor: getTeamDetails(syncState.teamB).color, boxShadow: `0 0 15px ${getTeamDetails(syncState.teamB).color}` }} />
            {timerRunning ? (
              <h2 style={{ color: getTeamDetails(syncState.teamB).color }}>{syncState.teamB.toUpperCase()}</h2>
            ) : (
              <select
                value={syncState.teamB}
                onChange={(e) => changeTeam('B', e.target.value)}
                className="team-select-dropdown color-team-b"
                style={{
                  backgroundColor: getTeamDetails(syncState.teamB).color,
                  color: getTeamDetails(syncState.teamB).textColor,
                  borderColor: getTeamDetails(syncState.teamB).accentColor
                }}
              >
                {TEAMS_LIST.map(t => <option key={t.name} value={t.name}>{t.name.toUpperCase()}</option>)}
              </select>
            )}
          </div>
        </header>

        {/* Dashboard Main Grid */}
        <div className="dashboard-grid">
          {/* Main Field Panel */}
          <div className="field-panel-card">
            <canvas ref={canvasRef} width={fieldWidth} height={fieldHeight} className="field-canvas" />

            {/* Goal Score Alert Overlay */}
            {goalScoredOverlay && (
              <div className="goal-splash">
                <div className="goal-text-burst">GOAL!!!</div>
                <div className="goal-team-label">{goalScoredOverlay}</div>
              </div>
            )}

            {/* Simulation Instructions Overlay */}
            <div className="overlay-instructions">
              <span><strong>Keyboard Assist:</strong> Car A1 = WASD | Car B1 = Arrow Keys (If set to SIM mode)</span>
            </div>
          </div>

          {/* Configuration & Controls Sidebar */}
          <div className="sidebar-controls">
            {/* Play/Pause Buttons */}
            <div className="glass-panel match-actions">
              <h3>Match Controls</h3>
              <div className="btn-row">
                <button className={`btn-control ${timerRunning ? 'active' : ''}`} onClick={toggleMatch}>
                  {timerRunning ? <Pause size={18} /> : <Play size={18} />}
                  <span>{timerRunning ? 'PAUSE' : 'START'}</span>
                </button>
                <button className="btn-control reset" onClick={resetMatch}>
                  <RotateCcw size={18} />
                  <span>RESET</span>
                </button>
                <button className={`btn-sound ${soundOn ? 'sound-on' : 'sound-off'}`} onClick={() => setSoundOn(!soundOn)}>
                  {soundOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
                </button>
              </div>
            </div>

            {/* Connection list and hardware setup */}
            <div className="glass-panel robot-configs">
              <h3>Robot & Control Setup</h3>
              <div className="robot-list">
                {(['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4'] as RobotId[]).map((id) => {
                  const isTeamA = id.startsWith('A');
                  const driverName = syncState.controllers[id];
                  const hasHardware = syncState.robots[id];
                  const currentMode = robotModes[id];

                  return (
                    <div key={id} className={`robot-row-card team-${isTeamA ? 'a' : 'b'}`}>
                      <div className="robot-label">
                        <div className={`dot-indicator ${isTeamA ? 'team-a' : 'team-b'}`} />
                        <span>Car {id}</span>
                      </div>

                      <div className="mode-toggle">
                        <button 
                          className={`btn-toggle ${currentMode === 'sim' ? 'active' : ''}`}
                          onClick={() => toggleCarMode(id)}
                        >
                          <Monitor size={14} />
                          <span>Sim</span>
                        </button>
                        <button 
                          className={`btn-toggle ${currentMode === 'hw' ? 'active' : ''}`}
                          onClick={() => toggleCarMode(id)}
                        >
                          <Cpu size={14} />
                          <span>HW</span>
                        </button>
                      </div>

                      <div className="status-meta">
                        {currentMode === 'hw' && (
                          <span className={`badge-status ${hasHardware ? 'online' : 'offline'}`}>
                            {hasHardware ? 'Connected' : 'ESP32 Offline'}
                          </span>
                        )}
                        <span className="driver-tag">
                          {driverName ? `👤 ${driverName}` : 'No Driver'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Mobile Scan Join */}
            <div className="glass-panel qr-code-panel">
              <h3>Scan to Control</h3>
              <p>Connect your phone to Wi-Fi and scan to open joysticks:</p>
              <div className="qr-container">
                <QRCodeSVG value={qrUrl} size={110} bgColor="#1A1E24" fgColor="#FFFFFF" />
              </div>
              <span className="qr-url-text">{qrUrl}</span>
            </div>

            {/* Show Arduino Code Modal Trigger */}
            <button className="btn-arduino-code" onClick={() => setShowCodeModal(true)}>
              <Code size={16} /> Get ESP32 Arduino Code
            </button>
          </div>
        </div>

        {/* Arduino C++ Sketch Modal */}
        {showCodeModal && (
          <div className="modal-backdrop" onClick={() => setShowCodeModal(false)}>
            <div className="modal-content" onClick={e => e.stopPropagation()}>
              <div className="modal-header">
                <h2>ESP32 Arduino Firmware Code</h2>
                <button className="close-btn" onClick={() => setShowCodeModal(false)}>×</button>
              </div>
              <div className="modal-body">
                <p>Upload this sketch to your ESP32 Cars. Change `ssid`, `password`, and the server WebSocket host to match your network. Set `ROBOT_ID` for each car (e.g. "A1", "B1").</p>
                <pre className="code-pre">
{`// =========================================================================
// ESP32 Robot client for World Cup Robocar Hub
// Required Libraries: WebSocketsClient by Markus Sattler
// =========================================================================
#include <WiFi.h>
#include <WebSocketsClient.h>
#include <ArduinoJson.h> // Make sure ArduinoJson is installed

// Network Configurations
const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";

// Server Hub IP (Shown on Laptop Dashboard Screen)
const char* ws_host = "${syncState.localIp}";
const int ws_port = 5000;

// Robot configuration (Modify per car: "A1", "A2", "B1", "B2")
const String ROBOT_ID = "A1"; 

// Motor Pin Definitions (Adjust for your motor driver shield)
// Assuming standard H-bridge L298N/L9110S
const int LEFT_MOTOR_F = 18;  // GPIO for Left Forward
const int LEFT_MOTOR_B = 19;  // GPIO for Left Backward
const int RIGHT_MOTOR_F = 22; // GPIO for Right Forward
const int RIGHT_MOTOR_B = 23; // GPIO for Right Backward

WebSocketsClient webSocket;

void driveMotors(int leftSpeed, int rightSpeed) {
  // Left Motor
  if (leftSpeed > 0) {
    analogWrite(LEFT_MOTOR_F, leftSpeed);
    analogWrite(LEFT_MOTOR_B, 0);
  } else if (leftSpeed < 0) {
    analogWrite(LEFT_MOTOR_F, 0);
    analogWrite(LEFT_MOTOR_B, abs(leftSpeed));
  } else {
    analogWrite(LEFT_MOTOR_F, 0);
    analogWrite(LEFT_MOTOR_B, 0);
  }

  // Right Motor
  if (rightSpeed > 0) {
    analogWrite(RIGHT_MOTOR_F, rightSpeed);
    analogWrite(RIGHT_MOTOR_B, 0);
  } else if (rightSpeed < 0) {
    analogWrite(RIGHT_MOTOR_F, 0);
    analogWrite(RIGHT_MOTOR_B, abs(rightSpeed));
  } else {
    analogWrite(RIGHT_MOTOR_F, 0);
    analogWrite(RIGHT_MOTOR_B, 0);
  }
}

void webSocketEvent(WStype_t type, uint8_t * payload, length_t length) {
  switch(type) {
    case WStype_DISCONNECTED:
      Serial.println("[WS] Disconnected!");
      driveMotors(0, 0); // Stop motors on connection loss
      break;
    case WStype_CONNECTED: {
      Serial.println("[WS] Connected to Server!");
      // Register this robot on the hub
      String regMsg = "{\\"type\\":\\"register_robot\\",\\"id\\":\\"" + ROBOT_ID + "\\"\\"}";
      webSocket.sendTXT(regMsg);
      break;
    }
    case WStype_TEXT: {
      DynamicJsonDocument doc(256);
      deserializeJson(doc, payload);
      
      if (doc["type"] == "drive") {
        int left = doc["left"];
        int right = doc["right"];
        driveMotors(left, right);
      }
      break;
    }
  }
}

void setup() {
  Serial.begin(115200);
  
  pinMode(LEFT_MOTOR_F, OUTPUT);
  pinMode(LEFT_MOTOR_B, OUTPUT);
  pinMode(RIGHT_MOTOR_F, OUTPUT);
  pinMode(RIGHT_MOTOR_B, OUTPUT);
  
  driveMotors(0, 0); // Start stopped

  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\\nWiFi Connected!");
  Serial.print("Local IP: ");
  Serial.println(WiFi.localIP());

  // Connect to Laptop websocket server
  webSocket.begin(ws_host, ws_port, "/");
  webSocket.onEvent(webSocketEvent);
  webSocket.setReconnectInterval(2000);
}

void loop() {
  webSocket.loop();
}`}
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  // ============================================================================
  // Render Mobile Controller View
  // ============================================================================
  const renderController = () => {
    if (!isMobileRegistered) {
      return (
        <div className="mobile-join-container">
          <header className="mobile-header">
            ⚽ <h3>WORLD CUP CONTROLLER</h3>
          </header>
          <main className="mobile-card">
            <h2>Player Registration</h2>
            <p>Connect your phone to the same Wi-Fi router as the score board laptop.</p>
            
            <div className="input-group">
              <label>Enter Your Name</label>
              <input 
                type="text" 
                placeholder="e.g. John Doe"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                maxLength={12}
              />
            </div>

            <div className="robot-selection-zone">
              <label>Select Car to Drive</label>
              <div className="robot-options-grid">
                {(['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4'] as RobotId[]).map((id) => {
                  const isTeamA = id.startsWith('A');
                  const driver = syncState.controllers[id];
                  const isTaken = driver !== null;
                  const teamInfo = getTeamDetails(isTeamA ? syncState.teamA : syncState.teamB);

                  return (
                    <button
                      key={id}
                      className={`btn-select-robot ${isTaken ? 'taken' : ''}`}
                      style={{
                        borderLeft: `5px solid ${teamInfo.color}`,
                        backgroundColor: isTaken ? 'rgba(255, 255, 255, 0.02)' : 'rgba(255, 255, 255, 0.05)',
                      }}
                      disabled={isTaken}
                      onClick={() => claimRobot(id)}
                    >
                      <div className="robot-header">
                        <span className="car-id">Robot {id}</span>
                        <span className="team-indicator" style={{ color: teamInfo.color, fontWeight: 700 }}>
                          {teamInfo.name}
                        </span>
                      </div>
                      
                      <div className="robot-meta">
                        {isTaken ? (
                          <span className="taken-name">👤 Driver: {driver}</span>
                        ) : (
                          <span className="free-claim" style={{ color: teamInfo.color }}>Claim Slot →</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </main>
        </div>
      );
    }

    // Active controller screen with joystick
    const isTeamA = claimedCar?.startsWith('A');
    const matchStatusText = timerRunning ? 'MATCH RUNNING' : 'MATCH PAUSED';
    const teamInfo = getTeamDetails(isTeamA ? syncState.teamA : syncState.teamB);

    return (
      <div 
        className={`mobile-driving-container`}
        style={{ 
          borderTop: `6px solid ${teamInfo.color}`,
          background: `radial-gradient(circle at center, #1b2028 0%, #0f1115 100%)`
        }}
      >
        <header className="driving-header" style={{ borderBottom: `2.5px solid ${teamInfo.color}` }}>
          <div className="driver-profile">
            <span className="driver-avatar" style={{ color: teamInfo.color }}>⚽</span>
            <div className="driver-details">
              <h4>{playerName}</h4>
              <span style={{ color: 'var(--text-secondary)' }}>Driving Car {claimedCar} ({teamInfo.name})</span>
            </div>
          </div>
          <button 
            className="btn-release" 
            onClick={releaseRobot}
            style={{ 
              borderColor: teamInfo.color, 
              color: teamInfo.color, 
              backgroundColor: 'rgba(255, 255, 255, 0.02)'
            }}
          >
            Release
          </button>
        </header>

        <main className="joystick-arena">
          <div className="game-status-stripe" style={{ borderColor: teamInfo.color }}>
            <span className={`match-pulse ${timerRunning ? 'live' : 'paused'}`} style={{ backgroundColor: timerRunning ? teamInfo.color : '#ff3344' }} />
            <span style={{ color: timerRunning ? teamInfo.color : 'white' }}>{matchStatusText}</span>
          </div>

          <p className="joystick-info">Drag the joystick to drive your robot!</p>

          <Joystick onChange={handleJoystickMove} disabled={!timerRunning} />

          {!timerRunning && (
            <div className="paused-alert-box" style={{ borderColor: 'rgba(255, 255, 255, 0.1)', background: 'rgba(255, 255, 255, 0.02)' }}>
              <h3 style={{ color: teamInfo.color }}>Waiting for Referee</h3>
              <p>Controls are disabled until the match timer starts on the scoreboard.</p>
            </div>
          )}
        </main>
      </div>
    );
  };

  return (
    <div className="app-root">
      {view === 'dashboard' ? renderDashboard() : renderController()}
    </div>
  );
}
