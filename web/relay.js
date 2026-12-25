// Verschluesselte Verbindung zwischen Mitspielern. Kein DOM, kein Spielwissen.
// Die Nachrichten laufen ueber oeffentliche MQTT-Vermittler; lesbar sind sie nur mit dem Einladungscode.
export const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', enc = new TextEncoder(), dec = new TextDecoder();
const random = n => [...crypto.getRandomValues(new Uint8Array(n))];
export const newId = () => random(8).map(b => b.toString(16).padStart(2, '0')).join('');
export const newCode = () => 'RP-' + random(20).map((b, i) => (i && i % 5 === 0 ? '-' : '') + ABC[b % 32]).join('');
/** Liest einen Code, auch mit Text drumherum oder ohne Bindestriche; optional "@wss://eigener-vermittler". */
export function parseCode(s) {
  const relay = /@(wss?:\/\/[^\s]+)/i.exec(s)?.[1] || '', m = /RP[-\s]?((?:[A-HJ-NP-Z2-9][-\s]*){20})(?![A-Z0-9])/i.exec(s.replace(/@wss?:.*$/i, '')); if (!m) return null;
  return { code: 'RP-' + m[1].replace(/[-\s]/g, '').toUpperCase().match(/.{5}/g).join('-'), relay };
}

const sha = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
export async function lock(code) {
  const topic = 'rp1/' + [...(await sha('topic:' + code)).slice(0, 16)].map(b => b.toString(16).padStart(2, '0')).join('');
  const key = await crypto.subtle.importKey('raw', await sha('key:' + code), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return {
    topic,
    seal: async o => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(o)))), out = new Uint8Array(12 + c.length); out.set(iv); out.set(c, 12); return out; },
    open: async b => JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12)))),
  };
}

/* ---------- MQTT 3.1.1, nur was hier gebraucht wird ---------- */
const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
export function packet(head, body) { const len = []; let n = body.length; do { let b = n % 128; n = n >> 7; if (n) b |= 128; len.push(b); } while (n); const out = new Uint8Array(1 + len.length + body.length); out[0] = head; out.set(len, 1); out.set(body, 1 + len.length); return out; }
/** Zerlegt den Eingang in ganze Pakete; ein angefangenes bleibt als rest stehen. */
export function unpack(buf) {
  const list = []; let i = 0;
  while (i + 1 < buf.length) {
    let n = 0, f = 1, j = i + 1, b; do { if (j >= buf.length) return { list, rest: buf.slice(i) }; b = buf[j++]; n += (b & 127) * f; f *= 128; } while (b & 128 && f <= 2097152);
    if (n > 262144) throw new Error('Paket zu gross'); if (j + n > buf.length) break;
    list.push({ type: buf[i] >> 4, qos: buf[i] >> 1 & 3, body: buf.slice(j, j + n) }); i = j + n;
  }
  return { list, rest: buf.slice(i) };
}

/** Eine Leitung zu einem Vermittler, verbindet sich selbst neu. */
function line(url, topic, onData, onState) {
  let ws, up = false, wait = 2000, dead = false, buf = new Uint8Array(0), timer;
  const state = x => { if (up !== x) { up = x; onState(); } };
  const open = () => {
    if (dead) return; buf = new Uint8Array(0);
    try { ws = new WebSocket(url, 'mqtt'); } catch { return; }
    const s = ws; s.binaryType = 'arraybuffer';
    s.onopen = () => s.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 60, ...str('rp' + newId())]));
    s.onmessage = e => {
      const n = new Uint8Array(e.data), all = new Uint8Array(buf.length + n.length); all.set(buf); all.set(n, buf.length);
      let r; try { r = unpack(all); } catch { return s.close(); } buf = r.rest;
      for (const p of r.list) {
        if (p.type === 2) { if (p.body[1]) { s.close(); continue; } s.send(packet(0x82, [0, 1, ...str(topic), 0])); }
        else if (p.type === 9) { if (p.body[2] === 128) { s.close(); continue; } wait = 2000; state(true); }
        else if (p.type === 3) { const l = p.body[0] << 8 | p.body[1]; onData(p.body.slice(2 + l + (p.qos ? 2 : 0))); }
      }
    };
    s.onclose = () => { if (s !== ws) return; state(false); if (!dead) { timer = setTimeout(open, wait); wait = Math.min(60000, wait * 2); } };
  };
  open();
  return { get up() { return up; }, send: b => { if (up && ws.readyState === 1) ws.send(packet(0x30, new Uint8Array([...str(topic), ...b]))); }, close: () => { dead = true; clearTimeout(timer); up = false; try { if (ws.readyState === 1) ws.send(new Uint8Array([0xe0, 0])); ws.close(); } catch { /* war nie offen */ } } };
}

/** Raum betreten. Nachrichten gehen ueber alle Vermittler; faellt einer aus, traegt der andere. */
export async function join({ code, relay }, onMessage, onState) {
  const k = await lock(code), lines = [];
  const data = b => { if (b.length > 28) k.open(b).then(onMessage, () => {}); };
  for (const u of relay ? [relay] : RELAYS) lines.push(line(u, k.topic, data, () => onState(lines.filter(l => l.up).length)));
  return { get up() { return lines.filter(l => l.up).length; }, send: async o => { const b = await k.seal(o); for (const l of lines) l.send(b); }, close: () => lines.forEach(l => l.close()) };
}
