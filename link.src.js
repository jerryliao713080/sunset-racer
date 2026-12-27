/* Online play: how two browsers find each other and talk.
   There is no server of our own. A host announces its room through public Nostr relays (short signed messages that relays pass on and
   do not keep); a guest answers there once, sealed so that only the host can read it, and from then on the two talk directly over WebRTC.
   Guests only ever connect to the host, so nobody but the host learns their address. */
import * as secp from '@noble/secp256k1';
const te = new TextEncoder(), td = new TextDecoder(), KIND = 28531, APP = 'sunset-racer:1:';
const RELAYS = ['yabu.me', 'relay.primal.net', 'relay.snort.social', 'nostr-pub.wellorder.net', 'relay.nostr.net', 'nostr.data.haus', 'relay.angor.io', 'relay.fundstr.me', 'nostr.sathoarder.com', 'relay.mostro.network', 'nostrelay.circum.space', 'bucket.coracle.social'].map(h => 'wss://' + h);
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }];
const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join(''), unhex = s => Uint8Array.from(s.match(/../g) || [], h => parseInt(h, 16));
const b64 = b => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s); }, unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const sha = async b => new Uint8Array(await crypto.subtle.digest('SHA-256', b)), wait = ms => new Promise(r => setTimeout(r, ms));
export const token = (n = 8) => hex(crypto.getRandomValues(new Uint8Array(n)));

export const makeLink = (opt = {}) => {
  const urls = opt.relays || RELAYS, { secretKey: sk, publicKey: pk } = secp.schnorr.keygen(), pub = hex(pk), L = { pub }, subs = new Map(), socks = [], seen = new Set(), keys = new Map();
  let on = 0, waiting = [];
  // ---------- signed messages on the relays ----------
  const idOf = e => sha(te.encode(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content])));
  const sign = async (topic, content) => { const e = { pubkey: pub, created_at: Math.floor(Date.now() / 1000), kind: KIND, tags: [['x', APP + topic]], content }, id = await idOf(e); return { ...e, id: hex(id), sig: hex(await secp.schnorr.signAsync(id, sk)) }; };
  const box = async who => { let k = keys.get(who); if (!k) { const s = secp.getSharedSecret(sk, unhex('02' + who)); k = await crypto.subtle.importKey('raw', await sha(s.slice(1, 33)), 'AES-GCM', false, ['encrypt', 'decrypt']); keys.set(who, k); } return k; };
  const seal = async (who, o) => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await box(who), te.encode(JSON.stringify(o)))), a = new Uint8Array(12 + c.length); a.set(iv); a.set(c, 12); return b64(a); };
  const unseal = async (who, s) => { const a = unb64(s); return JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: a.slice(0, 12) }, await box(who), a.slice(12)))); };
  const push = (w, m) => { try { w.send(JSON.stringify(m)); } catch (e) {} }, live = () => socks.filter(s => s.w && s.w.readyState == 1);
  const say = async (topic, content) => { const e = await sign(topic, typeof content == 'string' ? content : JSON.stringify(content)), l = live(); if (!l.length) waiting.push([performance.now(), e]); for (const s of l) push(s.w, ['EVENT', e]); return e; };
  const req = (s, topic) => push(s.w, ['REQ', topic.replace(/[^\w-]/g, '-').slice(-40), { kinds: [KIND], '#x': [APP + topic], since: Math.floor(Date.now() / 1000) - 60 }]);
  const got = async (s, m) => { if (!Array.isArray(m)) return; if (m[0] == 'EOSE') { s.live.add(m[1]); return; } if (m[0] != 'EVENT' || !s.live.has(m[1])) return; // what a relay had stored from before is stale: only live messages count
    const e = m[2]; if (!e || e.kind != KIND || e.pubkey == pub || typeof e.content != 'string' || e.content.length > 16000 || seen.has(e.id)) return; const tp = e.tags?.[0]?.[1], f = typeof tp == 'string' && tp.startsWith(APP) && subs.get(tp.slice(APP.length)); if (!f) return;
    seen.add(e.id); if (seen.size > 3000) seen.delete(seen.values().next().value);
    try { const id = await idOf(e); if (hex(id) != e.id || !await secp.schnorr.verifyAsync(unhex(e.sig), id, unhex(e.pubkey))) return; f(e.pubkey, e.content); } catch (x) {} };
  const dial = s => { clearTimeout(s.tm); if (!on || s.w && s.w.readyState < 2) return; let w; try { w = new WebSocket(s.url); } catch (e) { s.bad = 1; return; } s.w = w; s.live = new Set(); const late = setTimeout(() => { if (w.readyState == 0) w.close(); }, 9000);
    w.onopen = () => { clearTimeout(late); s.n = 0; s.ok = 1; for (const t of subs.keys()) req(s, t); const now = performance.now(); waiting = waiting.filter(q => now - q[0] < 15000); setTimeout(() => { for (const q of waiting) push(w, ['EVENT', q[1]]); L.onopen?.(); }, 60); };
    w.onmessage = m => { try { got(s, JSON.parse(m.data)); } catch (e) {} };
    w.onclose = () => { clearTimeout(late); if (s.w != w) return; s.w = null; s.n++; if (on) s.tm = setTimeout(dial, Math.min(60000, 1500 * 2.4 ** s.n), s); }; };
  const redial = () => { if (on && !document.hidden) for (const s of socks) if (!s.w) { s.n = Math.min(s.n, 1); dial(s); } };
  L.open = () => { if (on) return redial(); on = 1; if (!socks.length) for (const url of urls) socks.push({ url, n: 0, live: new Set() }); for (const s of socks) dial(s); };
  L.close = () => { on = 0; for (const s of socks) { clearTimeout(s.tm); const w = s.w; s.w = null; w?.close(); } waiting = []; };
  L.state = () => ({ up: live().length, all: urls.length, tried: socks.filter(s => s.n > 0 || s.ok || s.bad).length });
  L.hear = (topic, f) => { subs.set(topic, f); for (const s of live()) req(s, topic); };
  L.deaf = topic => { subs.delete(topic); const id = topic.replace(/[^\w-]/g, '-').slice(-40); for (const s of live()) { push(s.w, ['CLOSE', id]); s.live.delete(id); } };
  L.say = say;
  for (const [t, n] of [[document, 'visibilitychange'], [window, 'online'], [window, 'pageshow']]) t.addEventListener(n, redial);

  // ---------- one direct connection: an ordered channel for messages, and one for car positions where a late packet is simply dropped ----------
  const wire = pc => { const k = { pc, up: 0, dead: 0, at: performance.now() }, r = pc.createDataChannel('r', { negotiated: true, id: 1 }), u = pc.createDataChannel('u', { negotiated: true, id: 2, ordered: false, maxRetransmits: 0 }); u.binaryType = 'arraybuffer';
    const end = () => { if (k.dead) return; k.dead = 1; k.up = 0; clearInterval(k.iv); try { pc.close(); } catch (e) {} k.onend?.(); }; k.end = () => { k.onend = null; end(); };
    k.ready = new Promise((ok, no) => { k.fail = no; r.onopen = () => { k.up = 1; k.at = performance.now(); ok(k); }; }); k.ready.catch(() => 0);
    r.onmessage = m => { k.at = performance.now(); if (typeof m.data != 'string' || m.data.length > 20000) return; let o; try { o = JSON.parse(m.data); } catch (e) { return; } if (o && typeof o == 'object' && o.k != 'hb') k.onmsg ? k.onmsg(o) : (k.q ||= []).push(o); };
    u.onmessage = m => { k.at = performance.now(); if (m.data instanceof ArrayBuffer && m.data.byteLength < 2000) k.onraw?.(m.data); };
    r.onclose = () => { if (k.up) end(); }; pc.onconnectionstatechange = () => { if (pc.connectionState == 'failed' || pc.connectionState == 'closed') { k.fail(Error('failed')); end(); } };
    k.send = o => { if (r.readyState == 'open') try { r.send(JSON.stringify(o)); return 1; } catch (e) {} return 0; }; k.raw = b => { if (u.readyState == 'open' && u.bufferedAmount < 6000) try { u.send(b); } catch (e) {} };
    // a phone that went to sleep or lost its network says nothing: notice it here, the browser itself may take half a minute
    k.iv = setInterval(() => { if (!k.up) return; k.send({ k: 'hb' }); if (performance.now() - k.at > 9000 && !document.hidden) end(); }, 1500); k.take = f => { k.onmsg = f; for (const o of k.q || []) f(o); k.q = null; }; return k; };
  const peer = () => new RTCPeerConnection({ iceServers: opt.ice || ICE, bundlePolicy: 'max-bundle' });
  // all routes go into one message; do not wait long for a slow STUN server once a public one is known
  const gather = pc => new Promise(r => { if (pc.iceGatheringState == 'complete') return r(); let t = setTimeout(r, 3500), s = 0; pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState == 'complete') { clearTimeout(t); r(); } }); pc.addEventListener('icecandidate', e => { if (!e.candidate) { clearTimeout(t); r(); } else if (/srflx/.test(e.candidate.candidate) && !s) { s = 1; clearTimeout(t); t = setTimeout(r, 350); } }); });
  const inbox = p => 'to:' + p.slice(0, 40); let asks = new Map(), door = null;
  const listen = () => { if (!subs.has(inbox(pub))) L.hear(inbox(pub), async (from, c) => { let o; try { o = await unseal(from, c); } catch (e) { return; } if (o.t == 'offer') door?.(from, o); else asks.get(o.q)?.(o); }); };

  // ---------- guest ----------
  L.join = async (host, hello = {}, ms = 14000) => { L.open(); listen(); const pc = peer(), k = wire(pc), q = token(4); let tm; try {
      await pc.setLocalDescription(await pc.createOffer()); await gather(pc); const ans = new Promise((ok, no) => { asks.set(q, ok); tm = setTimeout(() => no(Error('silent')), ms); }), msg = await seal(host, { t: 'offer', q, sdp: pc.localDescription.sdp, hello }); await say(inbox(host), msg); const again = setTimeout(async () => { if (asks.has(q)) await say(inbox(host), await seal(host, { t: 'offer', q, sdp: pc.localDescription.sdp, hello })); }, 3200);
      const a = await ans.finally(() => { clearTimeout(tm); clearTimeout(again); }); if (a.t == 'no') throw Error(a.why || 'no'); await pc.setRemoteDescription({ type: 'answer', sdp: a.sdp }); await Promise.race([k.ready, wait(ms).then(() => { throw Error('blocked'); })]); return k; }
    catch (e) { k.end(); throw e; } finally { asks.delete(q); } };

  // ---------- host: opts.ok(from, hello) says yes ('' ) or why not; opts.guest(link, hello) gets the open connection ----------
  L.host = ({ ok, guest }) => { const got = new Map(); let busy = 0; L.open(); listen(); door = async (from, o) => { if (typeof o.sdp != 'string' || o.sdp.length > 9000 || typeof o.q != 'string') return; const key = from + o.q; if (got.has(key)) { const a = got.get(key); if (a) say(inbox(from), await seal(from, a)); return; } got.set(key, null); if (got.size > 200) got.delete(got.keys().next().value);
      const back = async a => { got.set(key, a); await say(inbox(from), await seal(from, a)); }, why = busy > 5 ? 'busy' : ok(from, o.hello || {}); if (why) return back({ t: 'no', q: o.q, why }); busy++; let k; try { const pc = peer(); k = wire(pc); await pc.setRemoteDescription({ type: 'offer', sdp: o.sdp }); await pc.setLocalDescription(await pc.createAnswer()); await gather(pc); await back({ t: 'yes', q: o.q, sdp: pc.localDescription.sdp }); await Promise.race([k.ready, wait(16000).then(() => { throw Error('blocked'); })]); const no = ok(from, o.hello || {}); if (no) { k.send({ k: 'no', why: no }); setTimeout(k.end, 400); return; } guest(k, o.hello || {}, from); } catch (e) { k?.end(); L.onfail?.(e); } finally { busy--; } }; return () => { door = null; }; };
  return L; };
if (typeof window != 'undefined') window.SRLink = { makeLink, token, RELAYS };
