/* HMAC for the two signature figures. Uses the browser's WebCrypto when the page is on a
   secure origin, and these small SHA-1 / SHA-512 versions when it isn't (a plain http
   preview), so the figures give the same answers anywhere. */
const enc = new TextEncoder();

function sha1(m) {
  const l = m.length, n = Math.ceil((l + 9) / 64) * 64;
  const buf = new Uint8Array(n); buf.set(m); buf[l] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(n - 8, Math.floor((l * 8) / 2 ** 32)); dv.setUint32(n - 4, (l * 8) >>> 0);
  const h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
  const w = new Uint32Array(80);
  for (let o = 0; o < n; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 80; i++) { const x = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16]; w[i] = (x << 1) | (x >>> 31); }
    let [a, b, c, d, e] = h;
    for (let i = 0; i < 80; i++) {
      const f = i < 20 ? (b & c) | (~b & d) : i < 40 ? b ^ c ^ d : i < 60 ? (b & c) | (b & d) | (c & d) : b ^ c ^ d;
      const k = i < 20 ? 0x5a827999 : i < 40 ? 0x6ed9eba1 : i < 60 ? 0x8f1bbcdc : 0xca62c1d6;
      const t = (((a << 5) | (a >>> 27)) + f + e + k + w[i]) >>> 0;
      e = d; d = c; c = ((b << 30) | (b >>> 2)) >>> 0; b = a; a = t;
    }
    [a, b, c, d, e].forEach((v, i) => { h[i] = (h[i] + v) >>> 0; });
  }
  const out = new Uint8Array(20), ov = new DataView(out.buffer);
  h.forEach((v, i) => ov.setUint32(i * 4, v));
  return out;
}

// SHA-512 constants, derived rather than listed: the fractional parts of the square and
// cube roots of the first primes, to 64 bits.
const M = (1n << 64n) - 1n;
const iroot = (x, k) => { // floor of the k-th root of a BigInt
  let r = 1n << BigInt(Math.ceil(x.toString(2).length / k));
  for (;;) { const s = ((BigInt(k) - 1n) * r + x / r ** BigInt(k - 1)) / BigInt(k); if (s >= r) return r; r = s; }
};
let K, H0;
function consts() {
  const primes = [];
  for (let p = 2; primes.length < 80; p++) if (primes.every((q) => p % q)) primes.push(p);
  H0 = primes.slice(0, 8).map((p) => iroot(BigInt(p) << 128n, 2) & M);
  K = primes.map((p) => iroot(BigInt(p) << 192n, 3) & M);
}
const rotr = (x, n) => ((x >> n) | (x << (64n - n))) & M;

function sha512(m) {
  if (!K) consts();
  const l = m.length, n = Math.ceil((l + 17) / 128) * 128;
  const buf = new Uint8Array(n); buf.set(m); buf[l] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setBigUint64(n - 8, BigInt(l) * 8n);
  const h = H0.slice();
  const w = new Array(80);
  for (let o = 0; o < n; o += 128) {
    for (let i = 0; i < 16; i++) w[i] = dv.getBigUint64(o + i * 8);
    for (let i = 16; i < 80; i++) {
      const s0 = rotr(w[i - 15], 1n) ^ rotr(w[i - 15], 8n) ^ (w[i - 15] >> 7n);
      const s1 = rotr(w[i - 2], 19n) ^ rotr(w[i - 2], 61n) ^ (w[i - 2] >> 6n);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) & M;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 80; i++) {
      const S1 = rotr(e, 14n) ^ rotr(e, 18n) ^ rotr(e, 41n);
      const ch = (e & f) ^ (~e & M & g);
      const t1 = (hh + S1 + ch + K[i] + w[i]) & M;
      const S0 = rotr(a, 28n) ^ rotr(a, 34n) ^ rotr(a, 39n);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) & M;
      hh = g; g = f; f = e; e = (d + t1) & M; d = c; c = b; b = a; a = (t1 + t2) & M;
    }
    [a, b, c, d, e, f, g, hh].forEach((v, i) => { h[i] = (h[i] + v) & M; });
  }
  const out = new Uint8Array(64), ov = new DataView(out.buffer);
  h.forEach((v, i) => ov.setBigUint64(i * 8, v));
  return out;
}

function hmacJs(hash, key, msg) {
  const fn = hash === "SHA-1" ? sha1 : sha512, block = hash === "SHA-1" ? 64 : 128;
  let k = enc.encode(key);
  if (k.length > block) k = fn(k);
  const ipad = new Uint8Array(block), opad = new Uint8Array(block);
  for (let i = 0; i < block; i++) { ipad[i] = (k[i] || 0) ^ 0x36; opad[i] = (k[i] || 0) ^ 0x5c; }
  const m = enc.encode(msg);
  const inner = new Uint8Array(block + m.length); inner.set(ipad); inner.set(m, block);
  const ih = fn(inner);
  const outer = new Uint8Array(block + ih.length); outer.set(opad); outer.set(ih, block);
  return fn(outer);
}

/** HMAC of a string with a string key; hash is "SHA-1" or "SHA-512". Returns bytes. */
export async function hmac(hash, key, msg) {
  const subtle = globalThis.crypto && globalThis.crypto.subtle;
  if (subtle) {
    const k = await subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash }, false, ["sign"]);
    return new Uint8Array(await subtle.sign("HMAC", k, enc.encode(msg)));
  }
  return hmacJs(hash, key, msg);
}

export { hmacJs as _hmacJs };
