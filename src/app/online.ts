// Online 1v1 through the lockstep relay (server/relay.ts): the lobby (create a room, join one
// by its 4-letter code), the match (own taps go to the relay, confirmed frames come back as
// NetInput batches), state checkpoints, the leave flag, and resuming after a reload or a
// dropped link (the room, the seat and a token live in sessionStorage on the web; on Playgama,
// whose rules allow the Bridge's storage only, nowhere, so a reload there does not resume).
//
// A tap that cannot be sent (the link is down) is held and sent first once it is back, rather
// than lost; one held past HELD_MS goes nowhere, with the taps queued behind it (an outage of a
// minute would otherwise play the player's old taps on a board that has moved on). A resume at boot that comes back after the player has started something else (a
// solo match, a replay) gives up its seat instead of taking over what they are playing.

import { NetClient, relayUrl, type NetMsg } from '../net/netClient';
import type { FrameBatch } from '../net/frameBroadcast';
import { NetInput } from '../net/netInput';
import type { Engine } from '../sim/engine';
import type { Cmd, PackedCmd } from '../sim/input';
import { ENGINE_VERSION, PHASE_END, TEAM_BLUE } from '../sim/rules';
import { onlineConfig } from '../sim/setup';
import type { SimEvent } from '../sim/types';
import type { Status } from '../view/hud';
import { COL } from '../view/viewConst';
import { $ } from './dom';
import { playgamaBuild } from './host';
import type { AppState, Game } from './game';
import { T } from '../shared/i18n';
import { matchSecs, ONLINE_TAG } from './telemetry';

/** sessionStorage: { code, seat, token } of the live online match. */
export const ROOM_KEY = 'hexfront_room';
/** Two taps on the leave flag inside this window forfeit. */
const LEAVE_ARM_MS = 2500;
/** Online, this far behind (a reload, a long background), the loop (matchLoop.ts) plays up to the
 *  clock in one frame without effects; so a checkpoint that far back is sure to be overtaken by a
 *  later one before the frame ends, and is not hashed (sendHash). */
export const JUMP_BACKLOG = 150;
/** How long a tap the link was down for still goes out once it is back. */
export const HELD_MS = 3000;

export type OnlinePhase = 'off' | 'lobby' | 'waiting' | 'match' | 'over';

interface SavedRoom {
  code: string;
  seat: number;
  token: string;
}

const num = (v: unknown, d = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Where a player may be when the boot's resume answers and still be taken back into the match:
 *  the boot itself, the menu, or its how-to; anywhere else they have started something of their own. */
export function resumeHere(state: AppState): boolean {
  return state === 'boot' || state === 'menu' || state === 'howto';
}

export function loadRoom(raw: string | null): SavedRoom | null {
  try {
    const o = JSON.parse(raw ?? 'null') as Partial<SavedRoom> | null;
    if (!o || typeof o.code !== 'string' || typeof o.token !== 'string' || !o.code || !o.token) return null;
    return { code: o.code, seat: num(o.seat), token: o.token };
  } catch {
    return null;
  }
}

export class Online {
  client: NetClient | null = null;
  readonly url: string | null;
  phase: OnlinePhase = 'off';
  /** The create / join message to send once connected. */
  private pending: NetMsg | null = null;
  code = '';
  seat = 0;
  token = '';
  net: NetInput | null = null;
  peerOnline = true;
  desync = false;
  private leaveArm = 0;
  private lobbyMsg = '';
  /** A command the link was down for, sent before anything newer. */
  private held: Cmd | null = null;
  private heldAt = 0;
  /** Set from resume() at boot until the relay answers it. */
  private resuming = false;
  /** The newest checkpoint hash not sent yet. */
  private outHash: { tick: number; h: number } | null = null;

  constructor(private readonly g: Game, url: string | null = relayUrl()) {
    this.url = url;
  }

  available(): boolean {
    return !!this.url;
  }

  private ensureClient(): NetClient {
    if (this.client) return this.client;
    if (!this.url) throw new Error('no relay');
    this.client = new NetClient(this.url, {
      onOpen: () => this.onOpen(),
      onMessage: (m) => this.onMessage(m),
      onState: () => this.lobbyText(),
    });
    return this.client;
  }

  /** Drop the link and everything about the room (a no-op when there is no link). */
  stop(): void {
    if (!this.client) return;
    if (this.phase === 'waiting') this.client.send({ t: 'leave' });
    this.client.close();
    this.client = null;
    this.phase = 'off';
    this.pending = null;
    this.held = null;
    this.outHash = null;
    this.resuming = false;
    this.forget();
  }

  /** Where the room is kept for a reload: sessionStorage on the web, none on Playgama (its rules
   *  allow the Bridge's storage only). Null too when the browser refuses it (private mode). The
   *  platform's name is not enough: it says 'web' on the Bridge's mock and in the QA tool, where
   *  the rule is checked, so a page that carries the Bridge counts as Playgama whatever it says. */
  private store(): Storage | null {
    if (this.g.platform.name === 'playgama' || playgamaBuild()) return null;
    try {
      return globalThis.sessionStorage ?? null;
    } catch {
      return null;
    }
  }
  private remember(): void {
    try {
      this.store()?.setItem(ROOM_KEY, JSON.stringify({ code: this.code, seat: this.seat, token: this.token }));
    } catch {
      /* private mode: no resume after a reload */
    }
  }
  private forget(): void {
    try {
      this.store()?.removeItem(ROOM_KEY);
    } catch {
      /* private mode */
    }
  }
  private saved(): SavedRoom | null {
    try {
      return loadRoom(this.store()?.getItem(ROOM_KEY) ?? null);
    } catch {
      return null;
    }
  }

  /** At boot: a reload in the middle of an online match goes back into it. */
  resume(): void {
    const s = this.available() ? this.saved() : null;
    if (!s) return;
    Object.assign(this, { code: s.code, seat: s.seat, token: s.token, phase: 'match' });
    this.resuming = true;
    this.ensureClient().connect();
  }

  // ---------------- lobby ----------------
  open(): void {
    const g = this.g;
    g.sound.unlock();
    g.sound.play('tap');
    if (this.resuming) {
      // the boot's resume has not answered and the player went on to the lobby: the seat is
      // given up, as when they start anything else (the lobby would otherwise share a link
      // whose answer takes them back into the old match). A leave that cannot go out means the
      // link never opened, so the relay never had the resume either.
      this.client?.send({ t: 'leave' });
      this.drop();
    }
    g.state = 'online';
    this.phase = 'lobby';
    this.lobbyMsg = '';
    g.show('online');
    this.lobbyText();
  }

  private request(m: NetMsg): void {
    this.pending = m;
    this.lobbyMsg = '';
    const c = this.ensureClient();
    if (c.state === 'open') this.flushPending();
    else c.connect();
    this.lobbyText();
  }

  create(): void {
    this.g.sound.play('tap');
    this.request({ t: 'create', ev: ENGINE_VERSION });
  }

  join(): void {
    const input = $<HTMLInputElement>('codeIn');
    const code = input.value.trim().toUpperCase();
    if (code.length !== 4) {
      input.focus();
      this.g.sound.play('error');
      return;
    }
    this.g.sound.play('tap');
    this.request({ t: 'join', code, ev: ENGINE_VERSION });
  }

  cancel(): void {
    this.g.sound.play('tap');
    this.stop();
    this.g.toMenu();
  }

  private flushPending(): void {
    if (this.pending && this.client?.send(this.pending)) this.pending = null;
  }

  lobbyText(): void {
    if (this.g.state !== 'online') return;
    const st = this.client ? this.client.state : 'idle';
    const waiting = this.phase === 'waiting';
    const code = $('roomCode');
    code.textContent = waiting ? this.code : '';
    code.classList.toggle('hidden', !waiting);
    $('onlineForm').classList.toggle('hidden', waiting);
    let msg = this.lobbyMsg;
    if (!msg) {
      if (waiting) msg = T('shareCode') + '\n' + T('waitingRival');
      else if (this.pending && (st === 'connecting' || st === 'retry')) msg = st === 'retry' ? T('noServer') : T('connecting');
    }
    $('onlineMsg').textContent = msg;
  }

  // ---------------- link ----------------
  private onOpen(): void {
    if (this.phase === 'match' || this.phase === 'over') {
      this.client?.send({ t: 'resume', code: this.code, seat: this.seat, token: this.token, have: this.net ? this.net.confirmedTo : -1 });
    } else this.flushPending();
  }

  private onMessage(m: NetMsg): void {
    const g = this.g;
    switch (m.t) {
      case 'room':
        this.code = str(m.code);
        this.seat = num(m.seat);
        this.token = str(m.token);
        this.phase = 'waiting';
        this.lobbyText();
        break;
      case 'match_start':
        this.begin(num(m.seed), num(m.seat), num(m.startFrame));
        break;
      case 'frame_batch':
        this.net?.onBatch(m as unknown as FrameBatch);
        break;
      case 'conn_resync': {
        // the boot's resume answered after the player started something else (a match, a
        // replay, the campaign map, a brief, the board: all of them but the menu itself and its
        // how-to): that is theirs now, so the seat is given up (the rival wins at once) rather
        // than taken back. Not g.mode: everything off a match - the map, a brief - is still 'demo'.
        if (this.resuming && !resumeHere(g.state)) {
          this.client?.send({ t: 'leave' });
          this.drop();
          this.phase = 'off';
          break;
        }
        this.resuming = false;
        // the same match after a reconnect; or a page reload, where it is rebuilt from the seed
        const seed = num(m.seed) >>> 0;
        if (!this.net || g.mode !== 'online' || g.eng.config.seed !== seed) {
          this.code = str(m.code) || this.code;
          this.seat = num(m.seat);
          this.begin(num(m.seed), this.seat, num(m.startFrame));
        }
        const log = Array.isArray(m.log) ? (m.log as PackedCmd[]) : [];
        this.net?.onResync({ ...m, log, curFrame: num(m.curFrame) } as Parameters<NetInput['onResync']>[0]);
        break;
      }
      case 'cmd_drop':
        // the relay threw away a command of ours (too many queued ahead, or the seat's share of
        // the replay used up): the tap does nothing, so it sounds as refused, and its send time
        // is let go before it can be paired with a later command
        this.net?.dropSent();
        g.sound.play('error');
        break;
      case 'peer_status':
        if (m.seat !== this.seat) this.peerOnline = !!m.online;
        break;
      case 'desync':
        this.desync = true;
        g.renderer.banner(T('desync'), { size: 34, life: 2.5, color: '#fca5a5', y: 0.3 });
        break;
      case 'match_over':
        this.phase = 'over';
        if (!m.agree) this.desync = true;
        break;
      case 'room_closed':
        // a match cut short, or a room nobody joined in time (the relay's WAIT_ROOM_MS)
        if (this.phase === 'match' || this.phase === 'waiting') this.lobbyMsg = T('roomClosed');
        this.drop();
        if (this.phase === 'waiting' || this.phase === 'lobby') {
          this.phase = 'lobby';
          this.lobbyText();
        } else if (g.state === 'match' && g.mode === 'online' && g.eng.phase !== PHASE_END) {
          this.phase = 'off';
          g.tele.quit('dropped');
          g.toMenu();
        } else this.phase = 'off';
        break;
      case 'error':
        if (m.code === 'no_room' || m.code === 'version' || m.code === 'busy') {
          // version: the room's creator runs another build, whose sim would drift from ours;
          // busy: the relay has no room to spare (for this address, or at all)
          this.lobbyMsg = T(m.code === 'version' ? 'otherVersion' : m.code === 'busy' ? 'noServer' : 'noRoom');
          this.pending = null;
          g.sound.play('error');
          this.lobbyText();
        } else if (m.code === 'no_resume') {
          this.drop();
          const inMatch = g.state === 'match' && g.mode === 'online';
          this.phase = 'off';
          if (inMatch) g.tele.quit('dropped');
          if (inMatch || g.state === 'online') g.toMenu();
        }
        break;
      default:
        break;
    }
  }

  /** Close the link and forget the room, keeping the phase for the caller to decide. */
  private drop(): void {
    this.outHash = null;
    this.resuming = false;
    this.forget();
    this.client?.close();
    this.client = null;
  }

  // ---------------- match ----------------
  private begin(seed: number, seat: number, startFrame: number): void {
    const g = this.g;
    this.phase = 'match';
    this.seat = seat;
    this.peerOnline = true;
    this.desync = false;
    this.leaveArm = 0;
    this.held = null;
    this.outHash = null;
    this.remember();
    g.mode = 'online';
    g.tut = null;
    this.net = new NetInput({ seat, startFrame: startFrame | 0 });
    g.setupEngine(onlineConfig(seed), seat, this.net);
    g.recorder.start(g.eng, this.net.log, { mode: 'online', label: 'online', team: seat });
    g.show(null);
    g.state = 'match';
    const blue = seat === TEAM_BLUE;
    g.renderer.banner(blue ? T('sideBlue') : T('sideRed'), { size: 40, life: 2.2, color: blue ? '#93c5fd' : '#fca5a5', y: 0.62 });
    g.sound.music('battle');
    g.platform.level('level_started', g.tele.start(ONLINE_TAG, matchSecs(g.eng)));
    g.platform.gameplayStart();
  }

  /** The player's taps since the last frame go to the relay (it stamps the frame). One the link
   *  is down for is held and goes first once it is back; a forfeit since then goes instead. */
  sendInput(): void {
    this.flushHash();
    const col = this.g.collector;
    if (this.held && col.ff) this.held = null;
    if (this.held && Date.now() - this.heldAt > HELD_MS) {
      this.held = null;
      col.flips.length = 0;
    }
    const c = this.held ?? col.drain();
    if (!c) return;
    if (this.client?.send({ t: 'cmd', c: [c.flip, 0, 0, c.ff] })) {
      this.held = null;
      this.net?.noteSent();
    } else if (c !== this.held) {
      this.held = c;
      this.heldAt = Date.now();
    }
  }

  /** A checkpoint's hash, sent with the next frame's input. Only the newest of a frame goes: a
   *  reload or a tab back from the background plays minutes of match in one frame, and a hash
   *  for each of those checkpoints would be hundreds of messages at once, past what the relay
   *  takes from one socket (and checkpoints it has already been sent, which it ignores). */
  sendHash(eng: Engine): void {
    // and in that one-frame catch-up, the checkpoints a later one will replace are not hashed
    if (this.net && this.net.backlog(eng.tick) > JUMP_BACKLOG) return;
    this.outHash = { tick: eng.tick, h: eng.hash() };
  }
  private flushHash(): void {
    const o = this.outHash;
    if (!o) return;
    this.outHash = null;
    this.client?.send({ t: 'hash', tick: o.tick, h: o.h });
  }

  matchOver(eng: Engine, e: SimEvent): void {
    // the last checkpoint first: held for the next frame, it would reach a room already closed
    this.flushHash();
    this.client?.send({ t: 'over', tick: eng.tick, winner: e.winner ?? 0, h: eng.hash() });
    this.phase = 'over';
    this.forget();
    $('leaveBtn').classList.add('hidden');
  }

  /** The leave flag: the first tap arms it, a second within LEAVE_ARM_MS forfeits. */
  leave(): void {
    const g = this.g;
    if (!(g.state === 'match' && g.mode === 'online')) return;
    const now = performance.now();
    if (now - this.leaveArm > LEAVE_ARM_MS) {
      this.leaveArm = now;
      g.renderer.banner(T('leaveConfirm'), { size: 26, life: 2.4, color: COL.coin, y: 0.3 });
      g.sound.play('tap');
      return;
    }
    this.leaveArm = 0;
    g.collector.forfeit();
  }

  /** The HUD's link line during an online match. */
  statusLine(): Status {
    if (this.desync) return { text: T('desync'), color: '#fca5a5' };
    if (!this.client || this.client.state !== 'open') return { text: T('reconnecting'), color: COL.coin };
    if (!this.peerOnline) return { text: T('rivalOffline'), color: '#fdba74' };
    if (this.g.loop.backlog() > 30) return { text: T('syncing'), color: COL.coin };
    return { text: `${Math.round(this.client.rtt)} ms`, color: 'rgba(203,213,225,0.8)' };
  }
}
