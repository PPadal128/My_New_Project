import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Bar,
  Doughnut,
  Line,
  Pie,
} from 'react-chartjs-2';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import './index.css';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Filler, Tooltip, Legend);

const API_BASE = 'http://localhost:8018';
const LANES = [100, 200, 300];
const GAME_W = 400;
const GAME_H = 700;
const REWARDS = [
  { key: 'banana', label: 'Banana', color: '#ffbf47' },
  { key: 'key', label: 'Key', color: '#f6d48f' },
  { key: 'gem', label: 'Gem', color: '#33c79a' },
  { key: 'shield', label: 'Shield', color: '#16697a' },
  { key: 'booster', label: 'Booster', color: '#e75829' },
];

function emptyDashboard(player = {}) {
  return {
    player,
    summary: {
      total_games: 0,
      best_score: 0,
      avg_score: 0,
      total_coins: 0,
      total_distance: 0,
      favorite_lane: 'Not enough data',
      rank: null,
    },
    event_counts: [],
    action_summary: { movement: [], survival: [], rewards: [] },
    insights: ['Start a run to generate insights.'],
    analytics_lab: {
      playstyle: { label: 'Unknown', description: '' },
      descriptive: { avg_survival_time: 0 },
      predictive: { crash_risk_label: 'Unknown', crash_risk_score: 0, next_score_range: '-' },
      scores: { stability_score: 0, improvement_score: 0, risk_index: 0, reward_efficiency: 0 },
      trends: { score: [], score_moving_average: [], survival: [], coins: [], distance: [] },
      distributions: { lanes: [], crashes: [], rewards: [], outcomes: [], survival_histogram: [] },
      action_mix: [],
      correlation: { labels: [], matrix: [] },
      comparison: {},
      recommendation: '',
    },
    recent_runs: [],
    leaderboard: [],
    sessions: [],
  };
}

function fallbackResponse(path) {
  if (path.startsWith('/dashboard/player/')) return emptyDashboard();
  if (path.startsWith('/sessions/')) return { sessions: [] };
  if (path.startsWith('/dashboard/events')) return { events: [] };
  if (path.startsWith('/dashboard/users')) return { users: [] };
  if (path.startsWith('/dashboard/summary')) return emptyDashboard().summary;
  return { ok: false, offline: true };
}

function uuid() {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

function slug(value) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'player';
}

async function api(path, options = {}) {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    if (!res.ok) return fallbackResponse(path);
    const text = await res.text();
    return text ? JSON.parse(text) : { ok: true };
  } catch {
    return fallbackResponse(path);
  }
}

function getStoredPlayer() {
  return JSON.parse(localStorage.getItem('runner_player') || 'null');
}

function storePlayer(player) {
  localStorage.setItem('runner_player', JSON.stringify(player));
}

function Monkey({ compact = false }) {
  return (
    <div className={`relative ${compact ? 'h-16 w-16' : 'h-24 w-24'}`} aria-hidden="true">
      <div className="absolute left-7 top-7 h-9 w-10 rounded-full bg-[#8a4a24] ring-4 ring-ink" />
      <div className="absolute left-4 top-4 h-7 w-7 rounded-full bg-[#8a4a24] ring-4 ring-ink" />
      <div className="absolute right-4 top-4 h-7 w-7 rounded-full bg-[#8a4a24] ring-4 ring-ink" />
      <div className="absolute left-9 top-10 h-5 w-6 rounded-full bg-[#f6d48f]" />
      <div className="absolute left-10 top-7 h-1.5 w-1.5 rounded-full bg-ink" />
      <div className="absolute right-10 top-7 h-1.5 w-1.5 rounded-full bg-ink" />
      <div className="absolute bottom-3 left-7 h-10 w-11 rounded-full bg-[#8a4a24] ring-4 ring-ink" />
    </div>
  );
}

function AuthScreen({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', username: '', age: '', password: '' });
  const [message, setMessage] = useState('');

  function submit(e) {
    e.preventDefault();
    const accounts = JSON.parse(localStorage.getItem('runner_accounts') || '[]');
    if (mode === 'signup') {
      if (accounts.some((a) => a.username === form.username.toLowerCase())) {
        setMessage('Username already exists. Try login.');
        return;
      }
      const player = {
        player_id: `${slug(form.username)}-${Date.now().toString(36)}`,
        player_name: form.name.trim() || form.username,
        age_group: form.age.trim(),
        username: form.username.toLowerCase(),
      };
      accounts.push({ ...player, password: form.password });
      localStorage.setItem('runner_accounts', JSON.stringify(accounts));
      storePlayer(player);
      onLogin(player);
      return;
    }
    const account = accounts.find((a) => a.username === form.username.toLowerCase() && a.password === form.password);
    if (!account) {
      setMessage('Invalid username/password. Create account if you are new.');
      return;
    }
    const player = {
      player_id: account.player_id,
      player_name: account.player_name,
      age_group: account.age_group,
      username: account.username,
    };
    storePlayer(player);
    onLogin(player);
  }

  return (
    <main className="mx-auto grid min-h-screen w-[min(1100px,94vw)] grid-cols-1 items-center gap-10 py-10 lg:grid-cols-[1fr_420px]">
      <section>
        <p className="font-body text-xs font-black uppercase tracking-[.18em] text-river">Monkey Runner Intelligence</p>
        <h1 className="mt-3 max-w-[8ch] font-display text-7xl font-black leading-[.82] tracking-[-.07em] md:text-8xl">Play. Track. Improve.</h1>
        <p className="mt-6 max-w-xl font-body text-lg font-bold leading-8 text-ink/70">Create a player account to connect gameplay, sessions, rewards, charts, and ML-style insights into one personal dashboard.</p>
        <div className="mt-8 flex gap-3 text-sm font-black text-ink/75">
          <span className="rounded-full bg-white/40 px-4 py-2">3-lane runner</span>
          <span className="rounded-full bg-white/40 px-4 py-2">FastAPI + MongoDB</span>
          <span className="rounded-full bg-white/40 px-4 py-2">Chart.js ML dashboard</span>
        </div>
      </section>
      <section className="card p-7">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-4xl font-black leading-none">{mode === 'login' ? 'Login' : 'Create Account'}</h2>
          <Monkey compact />
        </div>
        <form onSubmit={submit} className="grid gap-3">
          {mode === 'signup' && <input className="rounded-2xl border-2 border-ink bg-white/80 p-3 font-body font-bold" placeholder="Player name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />}
          {mode === 'signup' && <input className="rounded-2xl border-2 border-ink bg-white/80 p-3 font-body font-bold" placeholder="Age / group" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} />}
          <input className="rounded-2xl border-2 border-ink bg-white/80 p-3 font-body font-bold" placeholder="Username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required />
          <input className="rounded-2xl border-2 border-ink bg-white/80 p-3 font-body font-bold" type="password" placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          {message && <p className="font-body text-sm font-black text-[#9a2f1d]">{message}</p>}
          <button className="btn btn-primary mt-2" type="submit">{mode === 'login' ? 'Enter Main Page' : 'Create & Enter'}</button>
        </form>
        <button className="mt-5 font-body text-sm font-black text-river underline decoration-4" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setMessage(''); }}>
          {mode === 'login' ? 'New player? Create account' : 'Already have an account? Login'}
        </button>
      </section>
    </main>
  );
}

function useTracker(player) {
  const sessionIdRef = useRef(null);
  const eventBase = useCallback((eventName, state = {}, extra = {}) => ({
    event_name: eventName,
    payload: {
      player_id: player.player_id,
      user_id: player.player_id,
      player_name: player.player_name,
      user_name: player.player_name,
      session_id: sessionIdRef.current,
      score: state.score || 0,
      distance: state.distance || 0,
      lane: state.lane || 1,
      coins: state.coins || 0,
      run_time: state.timer || (state.startedAt ? Math.max(0, Math.round(((Date.now() - state.startedAt - (state.totalPausedMs || 0)) / 1000) * 10) / 10) : 0),
      reward_type: extra.reward_type || null,
      ...extra,
    },
    timestamp: new Date().toISOString(),
  }), [player]);

  const track = useCallback(async (eventName, state = {}, extra = {}) => {
    await api('/track', { method: 'POST', body: JSON.stringify(eventBase(eventName, state, extra)) });
  }, [eventBase]);

  return { sessionIdRef, track };
}

const defaultLive = {
  status: 'idle', score: 0, distance: 0, coins: 0, lane: 1, timer: 0, activeReward: 'none', sessionId: '-', startTime: '-', rewards: {}, jumps: 0, slides: 0, laneChanges: 0,
};

const GameCanvas = React.forwardRef(function GameCanvas({ player, onLive, onDashboard }, ref) {
  const canvasRef = useRef(null);
  const gameRef = useRef(null);
  const frameRef = useRef(null);
  const { sessionIdRef, track } = useTracker(player);
  const [status, setStatus] = useState('idle');

  const publish = useCallback(() => {
    const g = gameRef.current;
    if (!g) return;
    onLive({
      status: g.status,
      score: g.score,
      distance: g.distance,
      coins: g.coins,
      lane: g.lane,
      timer: elapsed(g),
      activeReward: g.activeReward || 'none',
      sessionId: g.sessionId || '-',
      startTime: g.startTime || '-',
      rewards: g.rewards,
      jumps: g.jumps,
      slides: g.slides,
      laneChanges: g.laneChanges,
    });
  }, [onLive]);

  function elapsed(g) {
    if (!g?.startedAt) return 0;
    const paused = g.pausedAt ? g.totalPausedMs + (Date.now() - g.pausedAt) : g.totalPausedMs;
    return Math.max(0, Math.round(((Date.now() - g.startedAt - paused) / 1000) * 10) / 10);
  }

  function makeState() {
    return {
      sessionId: uuid(), status: 'running', lane: 1, x: LANES[1], y: GAME_H - 120,
      isJumping: false, isSliding: false, jumpV: 0, slideTimer: 0,
      score: 0, distance: 0, coins: 0, frame: 0, speed: 5, obstacles: [], coinsList: [], rewardsList: [],
      rewards: {}, activeReward: 'none', jumps: 0, slides: 0, laneChanges: 0, startedAt: Date.now(), startTime: new Date().toISOString(), pausedAt: null, totalPausedMs: 0,
    };
  }

  const drawMonkey = (ctx, x, y, sliding) => {
    ctx.save();
    ctx.fillStyle = '#20130b'; ctx.beginPath(); ctx.arc(x - 18, y + 12, 11, 0, Math.PI * 2); ctx.arc(x + 18, y + 12, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a4a24'; ctx.beginPath(); ctx.ellipse(x, y + 45, 24, sliding ? 16 : 28, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a4a24'; ctx.beginPath(); ctx.arc(x, y + 14, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f6d48f'; ctx.beginPath(); ctx.ellipse(x, y + 22, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#20130b'; ctx.beginPath(); ctx.arc(x - 6, y + 10, 2, 0, Math.PI * 2); ctx.arc(x + 6, y + 10, 2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#20130b'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x + 22, y + 50); ctx.bezierCurveTo(x + 52, y + 30, x + 40, y - 4, x + 18, y + 8); ctx.stroke();
    ctx.restore();
  };

  const rectsOverlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const playerBox = (g) => ({ x: g.x - 22, y: g.isSliding ? g.y + 34 : g.y, w: 44, h: g.isSliding ? 38 : 72 });

  const draw = useCallback((ctx, g) => {
    ctx.clearRect(0, 0, GAME_W, GAME_H);
    ctx.fillStyle = '#8bd3c7'; ctx.fillRect(0, 0, GAME_W, GAME_H);
    ctx.fillStyle = '#f6d48f'; ctx.beginPath(); ctx.moveTo(72, 0); ctx.lineTo(328, 0); ctx.lineTo(386, GAME_H); ctx.lineTo(14, GAME_H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(32,19,11,.25)'; ctx.lineWidth = 4; LANES.forEach((lane) => { ctx.beginPath(); ctx.moveTo(lane, 0); ctx.lineTo(lane, GAME_H); ctx.stroke(); });
    for (let y = -80; y < GAME_H; y += 90) { const oy = (y + g.frame * g.speed) % 90; ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(196, oy, 8, 42); }
    g.coinsList.forEach((c) => { ctx.fillStyle = '#ffbf47'; ctx.beginPath(); ctx.arc(c.x + 12, c.y + 12, 12, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#20130b'; ctx.lineWidth = 3; ctx.stroke(); });
    g.rewardsList.forEach((r) => { ctx.fillStyle = '#20130b'; ctx.fillRect(r.x - 3, r.y - 3, 30, 30); ctx.fillStyle = r.color; ctx.beginPath(); ctx.roundRect(r.x, r.y, 24, 24, 8); ctx.fill(); });
    g.obstacles.forEach((o) => { ctx.fillStyle = '#20130b'; ctx.fillRect(o.x - 4, o.y - 4, o.w + 8, o.h + 8); ctx.fillStyle = '#16697a'; ctx.fillRect(o.x, o.y, o.w, o.h); });
    drawMonkey(ctx, g.x, g.y, g.isSliding);
  }, []);

  const finishSession = useCallback(async (statusValue, crashReason = 'none') => {
    const g = gameRef.current;
    if (!g || g.status === 'idle') return;
    g.status = statusValue;
    setStatus(statusValue);
    cancelAnimationFrame(frameRef.current);
    const endTime = new Date().toISOString();
    const duration = elapsed(g);
    if (statusValue === 'crashed') {
      void track('obstacle_hit', g, { reason: crashReason, crash_reason: crashReason, game_status: statusValue, status: statusValue });
    }
    void track(statusValue === 'cancelled' ? 'game_cancelled' : 'game_over', g, { reason: crashReason, crash_reason: crashReason, game_status: statusValue, status: statusValue });
    void api('/sessions/end', { method: 'POST', body: JSON.stringify({
      session_id: g.sessionId, player_id: player.player_id, end_time: endTime, duration, final_score: g.score,
      distance: g.distance, coins: g.coins, rewards: g.rewards, jumps: g.jumps, slides: g.slides,
      lane_changes: g.laneChanges, crash_reason: crashReason, status: statusValue,
    }) });
    publish();
    void onDashboard?.();
  }, [onDashboard, player.player_id, publish, track]);

  const loop = useCallback(() => {
    const g = gameRef.current;
    const canvas = canvasRef.current;
    if (!g || !canvas || g.status !== 'running') return;
    const ctx = canvas.getContext('2d');
    g.frame += 1; g.speed = 5 + Math.floor(g.frame / 600); g.score = Math.floor(g.frame / 4); g.distance = Math.floor(g.frame * g.speed * 0.18);
    g.x += (LANES[g.lane] - g.x) * 0.25;
    if (g.isJumping) { g.y += g.jumpV; g.jumpV += 0.9; if (g.y >= GAME_H - 120) { g.y = GAME_H - 120; g.isJumping = false; } }
    if (g.isSliding && --g.slideTimer <= 0) g.isSliding = false;
    if (g.frame % 70 === 0) { const lane = Math.floor(Math.random() * 3); g.obstacles.push({ x: LANES[lane] - 26, y: -60, w: 52, h: 58 }); }
    if (g.frame % 45 === 0) { const lane = Math.floor(Math.random() * 3); g.coinsList.push({ x: LANES[lane] - 12, y: -24, w: 24, h: 24 }); }
    if (g.frame % 190 === 0) { const lane = Math.floor(Math.random() * 3); const r = REWARDS[Math.floor(Math.random() * REWARDS.length)]; g.rewardsList.push({ ...r, x: LANES[lane] - 12, y: -24, w: 24, h: 24 }); }
    [...g.obstacles, ...g.coinsList, ...g.rewardsList].forEach((item) => { item.y += g.speed; });
    g.coinsList = g.coinsList.filter((coin) => { if (rectsOverlap(playerBox(g), coin)) { g.coins += 1; void track('coin_collected', g, { count: 1 }); return false; } return coin.y < GAME_H + 40; });
    g.rewardsList = g.rewardsList.filter((r) => { if (rectsOverlap(playerBox(g), r)) { g.rewards[r.label] = (g.rewards[r.label] || 0) + 1; g.activeReward = r.label; void track('reward_collected', g, { reward_type: r.key, reward_label: r.label, reward_name: r.label }); return false; } return r.y < GAME_H + 40; });
    if (g.obstacles.some((o) => rectsOverlap(playerBox(g), o))) { finishSession('crashed', 'obstacle_hit'); return; }
    g.obstacles = g.obstacles.filter((o) => o.y < GAME_H + 80);
    draw(ctx, g); publish(); frameRef.current = requestAnimationFrame(loop);
  }, [draw, finishSession, publish, track]);

  const start = useCallback(async () => {
    const current = gameRef.current;
    if (current && ['running', 'paused'].includes(current.status)) {
      current.status = 'cancelled';
      cancelAnimationFrame(frameRef.current);
    }
    const g = makeState(); gameRef.current = g; sessionIdRef.current = g.sessionId; setStatus('running');
    onLive({ ...defaultLive, status: 'running', sessionId: g.sessionId, startTime: g.startTime });
    frameRef.current = requestAnimationFrame(loop);
    void api('/sessions/start', { method: 'POST', body: JSON.stringify({ session_id: g.sessionId, player_id: player.player_id, player_name: player.player_name, start_time: g.startTime }) });
    void track('game_started', g);
  }, [loop, onLive, player.player_id, player.player_name, sessionIdRef, track]);

  const reset = useCallback(() => {
    const current = gameRef.current;
    if (current && ['running', 'paused'].includes(current.status)) {
      current.status = 'cancelled';
      void track('game_cancelled', current, { reason: 'refresh', crash_reason: 'refresh', game_status: 'cancelled', status: 'cancelled' });
      void api('/sessions/end', { method: 'POST', body: JSON.stringify({
        session_id: current.sessionId,
        player_id: player.player_id,
        end_time: new Date().toISOString(),
        duration: elapsed(current),
        final_score: current.score,
        distance: current.distance,
        coins: current.coins,
        rewards: current.rewards,
        jumps: current.jumps,
        slides: current.slides,
        lane_changes: current.laneChanges,
        crash_reason: 'refresh',
        status: 'cancelled',
      }) });
    }
    cancelAnimationFrame(frameRef.current);
    gameRef.current = null;
    sessionIdRef.current = null;
    setStatus('idle');
    onLive(defaultLive);
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) draw(ctx, { frame: 0, speed: 5, coinsList: [], rewardsList: [], obstacles: [], x: LANES[1], y: GAME_H - 120, isSliding: false });
  }, [draw, onLive, player.player_id, sessionIdRef, track]);

  React.useImperativeHandle(ref, () => ({ start, reset }), [reset, start]);

  const pause = () => { const g = gameRef.current; if (g?.status !== 'running') return; g.status = 'paused'; g.pausedAt = Date.now(); setStatus('paused'); cancelAnimationFrame(frameRef.current); void track('game_paused', g); publish(); };
  const resume = () => { const g = gameRef.current; if (g?.status !== 'paused') return; g.totalPausedMs += Date.now() - g.pausedAt; g.pausedAt = null; g.status = 'running'; setStatus('running'); void track('game_resumed', g); frameRef.current = requestAnimationFrame(loop); };
  const jump = useCallback(() => { const g = gameRef.current; if (!g || g.status !== 'running' || g.isJumping || g.isSliding) return; g.isJumping = true; g.jumpV = -18; g.jumps += 1; void track('player_jumped', g); }, [track]);
  const slide = useCallback(() => { const g = gameRef.current; if (!g || g.status !== 'running' || g.isJumping || g.isSliding) return; g.isSliding = true; g.slideTimer = 36; g.slides += 1; void track('player_slid', g); }, [track]);
  const move = useCallback((delta) => { const g = gameRef.current; if (!g || g.status !== 'running') return; const next = Math.max(0, Math.min(2, g.lane + delta)); if (next !== g.lane) { g.lane = next; g.laneChanges += 1; void track('lane_changed', g); } }, [track]);

  useEffect(() => {
    const handler = (e) => { if (e.key === 'ArrowLeft') move(-1); if (e.key === 'ArrowRight') move(1); if (e.key === 'ArrowUp') jump(); if (e.key === 'ArrowDown') slide(); };
    window.addEventListener('keydown', handler); return () => window.removeEventListener('keydown', handler);
  }, [jump, move, slide]);

  useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

  useEffect(() => { const ctx = canvasRef.current?.getContext('2d'); if (ctx) draw(ctx, { frame: 0, speed: 5, coinsList: [], rewardsList: [], obstacles: [], x: LANES[1], y: GAME_H - 120, isSliding: false }); }, [draw]);

  return (
    <section className="card relative overflow-hidden p-3">
      <div className="absolute left-4 top-4 z-10 flex flex-wrap gap-2 font-body text-xs font-black text-white drop-shadow"><span>Score</span><span>Distance</span><span>Coins</span></div>
      <canvas ref={canvasRef} width={GAME_W} height={GAME_H} className="w-full rounded-[22px] border-4 border-ink shadow-glow" />
      <div className="mt-4 grid grid-cols-3 gap-2 md:grid-cols-6">
        <button data-game-start onClick={() => { void start(); }} className="btn btn-primary">Start</button>
        <button onClick={pause} disabled={status !== 'running'} className="btn btn-secondary">Pause</button>
        <button onClick={resume} disabled={status !== 'paused'} className="btn btn-secondary">Resume</button>
        <button onClick={() => { void start(); }} className="btn btn-secondary">Restart</button>
        <button onClick={() => { void finishSession('cancelled', 'cancelled'); }} disabled={!['running', 'paused'].includes(status)} className="btn btn-danger">Cancel</button>
        <button onClick={async () => { await finishSession('cancelled', 'exit'); localStorage.removeItem('runner_player'); location.reload(); }} className="btn btn-danger">Exit</button>
      </div>
      <div className="mt-3 flex justify-center gap-2 font-body text-xs font-black text-ink/70"><span>← → lane</span><span>↑ jump</span><span>↓ slide</span></div>
    </section>
  );
});

function MetricCards({ dashboard }) {
  const s = dashboard?.summary || {};
  const cards = [
    ['Total Games Played', s.total_games], ['Best Score', s.best_score], ['Average Score', s.avg_score],
    ['Total Coins', s.total_coins], ['Total Distance', `${s.total_distance || 0}m`], ['Avg Survival Time', `${dashboard?.analytics_lab?.descriptive?.avg_survival_time || 0}s`],
  ];
  return <section className="grid grid-cols-2 gap-3 xl:grid-cols-6">{cards.map(([l, v]) => <article key={l} className="metric-card"><span className="metric-label">{l}</span><strong className="metric-value">{v ?? 0}</strong></article>)}</section>;
}

function LivePanel({ live }) {
  const items = [
    ['Status', live.status], ['Start Time', formatDateTime(live.startTime)], ['Current Score', live.score], ['Current Distance', `${live.distance}m`], ['Current Coins', live.coins], ['Current Lane', ['Left', 'Center', 'Right'][live.lane]], ['Active Reward', live.activeReward], ['Timer', `${live.timer}s`],
  ];
  return <section className="card p-5"><h2 className="font-display text-3xl font-black">Live Run Panel</h2><div className="mt-4 grid grid-cols-2 gap-3">{items.map(([l, v]) => <article className="metric-card" key={l}><span className="metric-label">{l}</span><strong className="metric-value text-lg">{v}</strong></article>)}</div></section>;
}

function chartOptions() { return { responsive: true, plugins: { legend: { labels: { color: '#20130b', font: { weight: 'bold' } } } }, scales: { x: { ticks: { color: '#20130b' } }, y: { ticks: { color: '#20130b' }, beginAtZero: true } } }; }
function chartData(label, values, color = '#e75829') { return { labels: values.map((_, i) => `S${i + 1}`), datasets: [{ label, data: values, borderColor: color, backgroundColor: `${color}55`, tension: 0.35, fill: true }] }; }
function pieData(items) {
  const filtered = (items || []).filter((x) => Number(x.count) > 0);
  if (!filtered.length) {
    return { labels: ['Waiting for data'], datasets: [{ data: [1], backgroundColor: ['#d9d4c8'] }] };
  }
  return { labels: filtered.map((x) => x.label), datasets: [{ data: filtered.map((x) => x.count), backgroundColor: ['#e75829', '#16697a', '#33c79a', '#ffbf47', '#8a4a24'] }] };
}

function formatDateTime(value) {
  if (!value || value === '-') return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString([], {
    month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

function activeLive(live) {
  return live?.status === 'running' || live?.status === 'paused';
}

function buildRealtimeSeries(sessions = [], live = defaultLive) {
  const completed = [...sessions]
    .filter((session) => session.session_id)
    .sort((a, b) => new Date(a.start_time || 0) - new Date(b.start_time || 0));
  const rows = completed.map((session) => ({
    session_id: session.session_id,
    score: Number(session.final_score || 0),
    distance: Number(session.distance || 0),
    survival: Number(session.duration || 0),
    coins: Number(session.coins || 0),
  }));
  if (activeLive(live) && live.sessionId && live.sessionId !== '-' && !rows.some((row) => row.session_id === live.sessionId)) {
    rows.push({
      session_id: live.sessionId,
      score: Number(live.score || 0),
      distance: Number(live.distance || 0),
      survival: Number(live.timer || 0),
      coins: Number(live.coins || 0),
    });
  }
  return {
    labels: rows.map((_, index) => activeLive(live) && index === rows.length - 1 ? 'Live' : `S${index + 1}`),
    score: rows.map((row) => row.score),
    distance: rows.map((row) => row.distance),
    survival: rows.map((row) => row.survival),
    coins: rows.map((row) => row.coins),
  };
}

function chartDataWithLabels(label, labels, values, color = '#e75829') {
  return {
    labels: labels.length ? labels : ['No data'],
    datasets: [{
      label,
      data: values.length ? values : [0],
      borderColor: color,
      backgroundColor: `${color}55`,
      tension: 0.35,
      fill: true,
    }],
  };
}

function sessionRowsWithLive(sessions = [], live = defaultLive) {
  const rows = [...sessions];
  if (activeLive(live) && live.sessionId && live.sessionId !== '-' && !rows.some((row) => row.session_id === live.sessionId)) {
    rows.unshift({
      session_id: live.sessionId,
      start_time: live.startTime,
      end_time: 'Running now',
      duration: live.timer,
      final_score: live.score,
      distance: live.distance,
      coins: live.coins,
      rewards: live.rewards || {},
      crash_reason: live.status,
      status: live.status,
    });
  }
  return rows;
}

function mergeCounts(stored = [], liveItems = []) {
  const counts = new Map();
  [...stored, ...liveItems].forEach((item) => {
    if (!item?.label) return;
    counts.set(item.label, (counts.get(item.label) || 0) + Number(item.count || 0));
  });
  return [...counts.entries()].map(([label, count]) => ({ label, count }));
}

function liveDashboardData(lab, dist, live) {
  const rewardItems = Object.entries(live.rewards || {}).map(([label, count]) => ({ label, count }));
  const liveActions = [
    { label: 'Lane', count: live.laneChanges || 0 },
    { label: 'Jump', count: live.jumps || 0 },
    { label: 'Slide', count: live.slides || 0 },
    { label: 'Rewards', count: rewardItems.reduce((total, item) => total + item.count, 0) },
  ];
  const laneLabel = ['Left', 'Center', 'Right'][live.lane] || 'Center';
  const liveLanes = activeLive(live) ? [{ label: laneLabel, count: Math.max(1, (live.laneChanges || 0) + 1) }] : [];
  const liveOutcome = activeLive(live) ? [{ label: live.status === 'paused' ? 'Paused' : 'Running', count: 1 }] : [];
  const crashRisk = activeLive(live)
    ? `${live.timer < 10 ? 'Learning' : live.laneChanges > live.timer ? 'Medium' : 'Low'} ${Math.min(100, Math.round((live.laneChanges || 0) * 4 + (live.timer < 10 ? 20 : 8)))}`
    : `${lab.predictive?.crash_risk_label || 'Unknown'} ${lab.predictive?.crash_risk_score || 0}`;

  return {
    actions: mergeCounts(lab.action_mix, liveActions),
    rewards: mergeCounts(dist.rewards, rewardItems),
    lanes: mergeCounts(dist.lanes, liveLanes),
    outcomes: mergeCounts(dist.outcomes, liveOutcome),
    insights: [
      ['Playstyle', activeLive(live) ? (live.coins > 0 ? 'Reward Chaser' : 'Live Runner') : (lab.playstyle?.label || 'Unknown')],
      ['Live Score', live.score || 0],
      ['Movement', `${live.laneChanges || 0} lanes / ${live.jumps || 0} jumps / ${live.slides || 0} slides`],
      ['Crash Risk', crashRisk],
      ['Next Target', activeLive(live) ? `${Math.max(50, Math.ceil((live.score + 50) / 50) * 50)} score` : (lab.predictive?.next_score_range || '-')],
    ],
  };
}

function Dashboard({ player, live, dashboard, refresh, goGame, resetAll }) {
  const lab = dashboard?.analytics_lab || {};
  const trends = lab.trends || {};
  const dist = lab.distributions || {};
  const predictive = lab.predictive || {};
  const scores = lab.scores || {};
  const sessions = dashboard?.sessions || [];
  const realtime = buildRealtimeSeries(sessions, live);
  const historyRows = sessionRowsWithLive(sessions, live);
  const liveData = liveDashboardData(lab, dist, live);
  return (
    <main className="mx-auto grid w-[min(1500px,96vw)] gap-5 py-6">
      <header className="card flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center">
        <div><p className="font-body text-xs font-black uppercase tracking-[.18em] text-river">ML Player Dashboard</p><h1 className="font-display text-5xl font-black leading-none">{player.player_name}</h1><p className="mt-2 font-body text-sm font-bold text-ink/70">Status: {live.status} | Session: {live.sessionId} | Start: {formatDateTime(live.startTime)}</p></div>
        <div className="flex gap-2"><button onClick={goGame} className="btn btn-secondary">Back</button><button onClick={resetAll || refresh} className="btn btn-primary">Refresh</button></div>
      </header>
      <MetricCards dashboard={dashboard} />
      <section className="grid gap-5 xl:grid-cols-[.8fr_1.2fr]"><LivePanel live={live} />
        <section className="card p-5"><h2 className="font-display text-3xl font-black">ML Insights Cards</h2><div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">{liveData.insights.map(([l, v]) => <article className="metric-card" key={l}><span className="metric-label">{l}</span><strong className="metric-value text-lg">{v}</strong></article>)}</div></section>
      </section>
      <section className="grid gap-5 xl:grid-cols-3"><div className="card p-5"><h3 className="font-display text-2xl font-black">Score Trend</h3><Line data={chartDataWithLabels('Score', realtime.labels, realtime.score)} options={chartOptions()} /></div><div className="card p-5"><h3 className="font-display text-2xl font-black">Distance Trend</h3><Line data={chartDataWithLabels('Distance', realtime.labels, realtime.distance, '#16697a')} options={chartOptions()} /></div><div className="card p-5"><h3 className="font-display text-2xl font-black">Survival Time</h3><Line data={chartDataWithLabels('Survival', realtime.labels, realtime.survival, '#33c79a')} options={chartOptions()} /></div></section>
      <section className="grid gap-5 xl:grid-cols-4"><div className="card p-5"><h3 className="font-display text-2xl font-black">Action Distribution</h3><Pie data={pieData(liveData.actions)} /></div><div className="card p-5"><h3 className="font-display text-2xl font-black">Rewards Breakdown</h3><Pie data={pieData(liveData.rewards)} /></div><div className="card p-5"><h3 className="font-display text-2xl font-black">Crash Reasons</h3><Bar data={{ labels: (dist.crashes?.length ? dist.crashes : [{ label: 'No crashes', count: 0 }]).map(x => x.label), datasets: [{ label: 'Crashes', data: (dist.crashes?.length ? dist.crashes : [{ count: 0 }]).map(x => x.count), backgroundColor: '#e75829' }] }} options={chartOptions()} /></div><div className="card p-5"><h3 className="font-display text-2xl font-black">Session Outcomes</h3><Doughnut data={pieData(liveData.outcomes)} /></div></section>
      <section className="grid gap-5 xl:grid-cols-2"><div className="card p-5"><h3 className="font-display text-2xl font-black">Lane Usage</h3><Bar data={{ labels: (liveData.lanes.length ? liveData.lanes : [{ label: 'Center', count: 0 }]).map(x => x.label), datasets: [{ label: 'Lane Usage', data: (liveData.lanes.length ? liveData.lanes : [{ count: 0 }]).map(x => x.count), backgroundColor: '#16697a' }] }} options={chartOptions()} /></div><div className="card p-5"><h3 className="font-display text-2xl font-black">Coins Per Session</h3><Bar data={{ labels: realtime.labels, datasets: [{ label: 'Coins', data: realtime.coins, backgroundColor: '#ffbf47' }] }} options={chartOptions()} /></div></section>
      <section className="card overflow-x-auto p-5"><h2 className="font-display text-3xl font-black">Session History</h2><table className="mt-4 w-full min-w-[900px] border-collapse font-body text-sm"><thead><tr>{['Session ID','Start Time','End Time','Duration','Score','Distance','Coins','Rewards','Crash Reason'].map(h => <th className="border-b-2 border-ink/20 p-3 text-left text-river" key={h}>{h}</th>)}</tr></thead><tbody>{historyRows.map(s => <tr key={s.session_id}>{[s.session_id?.slice(0,8), formatDateTime(s.start_time), s.end_time === 'Running now' ? 'Running now' : formatDateTime(s.end_time), `${s.duration || 0}s`, s.final_score, `${s.distance || 0}m`, s.coins, Object.values(s.rewards || {}).reduce((a,b)=>a+b,0), s.crash_reason].map((v,i)=><td className="border-b border-ink/10 p-3" key={i}>{v || '-'}</td>)}</tr>)}</tbody></table></section>
    </main>
  );
}

function App() {
  const [player, setPlayer] = useState(getStoredPlayer());
  const [view, setView] = useState('game');
  const [live, setLive] = useState(defaultLive);
  const [dashboard, setDashboard] = useState(null);
  const gameRef = useRef(null);

  const refreshDashboard = useCallback(async () => {
    if (!player) return;
    const [dash, sessions] = await Promise.all([
      api(`/dashboard/player/${player.player_id}`),
      api(`/sessions/${player.player_id}`),
    ]);
    setDashboard({ ...emptyDashboard(player), ...dash, sessions: sessions.sessions || [] });
  }, [player]);

  const resetEverything = useCallback(async () => {
    gameRef.current?.reset?.();
    setLive(defaultLive);
    setView('game');
    await refreshDashboard();
  }, [refreshDashboard]);

  useEffect(() => { void refreshDashboard(); }, [refreshDashboard]);
  if (!player) return <AuthScreen onLogin={setPlayer} />;

  return view === 'dashboard'
    ? <Dashboard player={player} live={live} dashboard={dashboard} refresh={refreshDashboard} resetAll={resetEverything} goGame={() => setView('game')} />
    : <main className="mx-auto grid min-h-screen w-[min(1450px,96vw)] grid-cols-1 items-center gap-8 py-8 xl:grid-cols-[.85fr_430px_.95fr]"><section><p className="font-body text-xs font-black uppercase tracking-[.18em] text-river">React + Tailwind Runner</p><h1 className="mt-3 max-w-[8ch] font-display text-7xl font-black leading-[.82] tracking-[-.07em]">Monkey Runner</h1><p className="mt-5 max-w-md font-body text-lg font-bold leading-8 text-ink/70">Play a 3-lane monkey runner while FastAPI and MongoDB capture player behavior for ML-style analytics.</p><div className="mt-6 flex flex-wrap gap-3"><button className="btn btn-primary" onClick={() => { document.querySelector('canvas')?.scrollIntoView({behavior:'smooth'}); void gameRef.current?.start(); }}>Start Game</button><button className="btn btn-secondary" onClick={() => { void refreshDashboard(); setView('dashboard'); }}>View Dashboard</button><button className="btn btn-secondary" onClick={() => { void resetEverything(); }}>Refresh</button><button className="btn btn-danger" onClick={() => { localStorage.removeItem('runner_player'); location.reload(); }}>Exit</button></div></section><GameCanvas ref={gameRef} player={player} onLive={setLive} onDashboard={refreshDashboard} /><section className="grid gap-4"><LivePanel live={live} /><MetricCards dashboard={dashboard} /><button className="btn btn-secondary" onClick={() => { void refreshDashboard(); setView('dashboard'); }}>Open Full ML Dashboard</button></section></main>;
}

createRoot(document.getElementById('root')).render(<App />);
