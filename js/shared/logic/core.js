/* SharedModule / Logic — namespace, errors and small helpers used by every module. */
window.K = window.K || {};

K.modules = {};          // each module registers its Data / Logic / UI parts here

/** A business-rule error that the UI shows to the user as a message. */
K.AppError = class AppError extends Error {
  constructor(message, code) { super(message); this.name = 'AppError'; this.code = code || 'ERROR'; }
};
/** Thrown when an actor is not allowed to do something (ASR-4, NFR-SE-01/02). */
K.AccessDenied = class AccessDenied extends K.AppError {
  constructor(message) { super(message || 'Access denied.', 'ACCESS_DENIED'); }
};

K.util = {
  DAY: 24 * 60 * 60 * 1000,
  uid(prefix) { return (prefix || '') + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); },
  round2(n) { return Math.round(n * 100) / 100; },
  addDays(date, days) { return new Date(new Date(date).getTime() + days * K.util.DAY); },
  /** whole days from a to b (b later => positive), counted on calendar dates */
  daysBetween(a, b) {
    const d1 = new Date(a); d1.setHours(0, 0, 0, 0);
    const d2 = new Date(b); d2.setHours(0, 0, 0, 0);
    return Math.round((d2 - d1) / K.util.DAY);
  },
  normalize(s) {
    return (s || '').toString().toLowerCase()
      .replace(/[ً-ْـ]/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim();
  },
  isEmail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s || ''); },
  isEgyptPhone(s) { return /^01[0125][0-9]{8}$/.test(s || ''); },
  clone(o) { return JSON.parse(JSON.stringify(o)); },
};

/* SHA-256 (synchronous) — passwords are stored only as salted hashes (NFR-SE-03).
   The production design uses bcrypt on the server; this prototype hashes on the client (C-3). */
K.sha256 = function (ascii) {
  function rightRotate(v, a) { return (v >>> a) | (v << (32 - a)); }
  const maxWord = Math.pow(2, 32); let result = '';
  const words = []; const asciiBitLength = ascii.length * 8;
  let hash = K.sha256.h = K.sha256.h || []; const k = K.sha256.k = K.sha256.k || [];
  let primeCounter = k.length; const isComposite = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (Math.pow(candidate, .5) * maxWord) | 0;
      k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  ascii = unescape(encodeURIComponent(ascii)) + '\x80';
  while (ascii.length % 64 - 56) ascii += '\x00';
  for (let i = 0; i < ascii.length; i++) {
    const j = ascii.charCodeAt(i);
    words[i >> 2] |= j << ((3 - i) % 4) * 8;
  }
  words[words.length] = ((asciiBitLength / maxWord) | 0);
  words[words.length] = (asciiBitLength);
  hash = hash.slice(0, 8);
  for (let j = 0; j < words.length;) {
    const w = words.slice(j, j += 16); const oldHash = hash;
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15], w2 = w[i - 2]; const a = hash[0], e = hash[4];
      const temp1 = hash[7] + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) + ((e & hash[5]) ^ ((~e) & hash[6])) + k[i] +
        (w[i] = (i < 16) ? w[i] : (w[i - 16] + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) | 0);
      const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash = [(temp1 + temp2) | 0].concat(hash); hash[4] = (hash[4] + temp1) | 0;
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }
  for (let i = 0; i < 8; i++) for (let j = 3; j + 1; j--) { const b = (hash[i] >> (j * 8)) & 255; result += ((b < 16) ? 0 : '') + b.toString(16); }
  return result;
};
K.hashPassword = function (password, salt) { return K.sha256(salt + ':' + password); };
