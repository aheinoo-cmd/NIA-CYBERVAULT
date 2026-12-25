"use strict";

const shiftChar = (char, shift) => {
  const base = char <= "Z" ? 65 : 97;
  return String.fromCharCode((char.charCodeAt(0) - base + shift + 26) % 26 + base);
};

const caesar = (text, key, decrypt) =>
  text.replace(/[a-z]/gi, c => shiftChar(c, decrypt ? -Number(key) : Number(key)));

const vigenere = (text, key, decrypt) => {
  let i = 0;
  return text.replace(/[a-z]/gi, c => {
    const shift = key.toUpperCase().charCodeAt(i++ % key.length) - 65;
    return shiftChar(c, decrypt ? -shift : shift);
  });
};

const xor = (text, key, decrypt) => {
  const encoder = new TextEncoder();
  const keyBytes = encoder.encode(key);
  let bytes;
  if (decrypt) {
    const clean = text.replace(/\s/g, "");
    if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(clean)) {
      throw new Error("This is not valid Base64. Paste the complete encrypted result.");
    }
    bytes = Uint8Array.from(atob(clean), c => c.charCodeAt(0));
  } else {
    bytes = encoder.encode(text);
  }
  const output = bytes.map((b, i) => b ^ keyBytes[i % keyBytes.length]);
  if (!decrypt) {
    let binary = "";
    output.forEach(b => binary += String.fromCharCode(b));
    return btoa(binary);
  }
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(output);
  } catch {
    throw new Error("The result is not valid UTF-8 text. Check the key and the encrypted text.");
  }
};

const methods = {
  caesar: {
    name: "Caesar Cipher", run: caesar, label: "Shift key (1–25)", hint: "For example, 3", mode: "numeric",
    encrypt: "Each English letter moves forward through the alphabet by the shift number. With a shift of 3, A becomes D.",
    decrypt: "Each English letter moves back by the same shift number. With a shift of 3, D becomes A.",
    check: k => !k.trim() ? "Enter a shift key." : !/^-?\d+$/.test(k.trim()) ? "Use a whole number, with no letters or decimals." : Number(k) < 1 || Number(k) > 25 ? "Choose a number from 1 to 25." : ""
  },
  vigenere: {
    name: "Vigenère Cipher", run: vigenere, label: "Secret keyword", hint: "For example, LEMON", mode: "text",
    encrypt: "Each letter of the repeating keyword sets a different forward shift. Spaces, numbers and punctuation stay unchanged.",
    decrypt: "The repeating keyword reverses each letter's shift. Use the same keyword that encrypted the message.",
    check: k => !k ? "Enter a secret keyword." : !/^[a-z]+$/i.test(k) ? "Please enter a keyword containing English letters only." : ""
  },
  xor: {
    name: "XOR Cipher", run: xor, label: "Secret key", hint: "Letters, numbers or symbols", mode: "text",
    encrypt: "Your message and key become UTF-8 bytes. The bytes are combined with XOR and shown as Base64.",
    decrypt: "Base64 is turned back into bytes and XORed with the same key. A wrong key cannot always be detected and may produce incorrect text.",
    check: k => k.trim() ? "" : "Enter a secret key."
  }
};

const $ = id => document.getElementById(id);
const [text, key, result, copy] = ["text", "key", "result", "copy"].map($);
const cards = document.querySelectorAll(".card");
const modes = document.querySelectorAll("[data-mode]");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let mode = "encrypt";
let method = null;
let toastTimer;

const setError = (field, message) => {
  $(field.id + "Error").textContent = message;
  field.classList.toggle("invalid", Boolean(message));
  field.setAttribute("aria-invalid", Boolean(message));
};

const clearResult = () => {
  result.value = "";
  copy.disabled = true;
  $("done").textContent = "";
  $("resultBox").classList.remove("success");
};

const updateCount = () => {
  const n = [...text.value].length;
  $("count").textContent = `${n} character${n === 1 ? "" : "s"}`;
};

const reset = keepKey => {
  text.value = "";
  if (!keepKey) key.value = "";
  setError(text, "");
  setError(key, "");
  updateCount();
  clearResult();
};

const textProblem = () => text.value.trim() ? "" : mode === "encrypt" ? "Enter a message to encrypt." : "Enter the encrypted message.";

const render = () => {
  const enc = mode === "encrypt";
  document.querySelector(".switch").classList.toggle("decrypting", !enc);
  modes.forEach(b => b.setAttribute("aria-pressed", b.dataset.mode === mode));
  cards.forEach(c => c.setAttribute("aria-pressed", c.dataset.method === method));
  $("status").textContent = enc ? "Encryption Mode" : "Decryption Mode";
  if (!method) return;
  const m = methods[method];
  $("methodName").textContent = `${m.name}: ${enc ? "Encryption" : "Decryption"}`;
  $("explain").textContent = m[mode];
  $("textLabel").textContent = enc ? "Text to Encrypt" : "Encrypted Text";
  text.placeholder = enc ? "Enter your secret message here..." : "Enter your encrypted message here...";
  $("keyLabel").textContent = m.label;
  key.placeholder = m.hint;
  key.inputMode = m.mode;
  $("run").textContent = enc ? "Encrypt Message" : "Decrypt Message";
  $("resultLabel").textContent = enc ? "Encrypted Result" : "Decrypted Result";
  $("hint").hidden = true;
  const box = $("workspace");
  box.hidden = false;
  box.classList.remove("enter");
  void box.offsetWidth;
  box.classList.add("enter");
};

modes.forEach(b => b.addEventListener("click", () => {
  if (b.dataset.mode === mode) return;
  mode = b.dataset.mode;
  reset(true);
  render();
}));

cards.forEach(c => c.addEventListener("click", () => {
  if (c.dataset.method === method) return;
  method = c.dataset.method;
  reset(false);
  render();
  $("workspace").scrollIntoView({ behavior: reduced.matches ? "auto" : "smooth", block: "nearest" });
}));

text.addEventListener("input", () => {
  updateCount();
  clearResult();
  if (text.classList.contains("invalid")) setError(text, textProblem());
});

key.addEventListener("input", () => {
  clearResult();
  if (key.classList.contains("invalid")) setError(key, methods[method].check(key.value));
});

$("form").addEventListener("submit", event => {
  event.preventDefault();
  clearResult();
  const m = methods[method];
  setError(text, textProblem());
  setError(key, m.check(key.value));
  const bad = document.querySelector("#form .invalid");
  if (bad) return bad.focus();
  try {
    result.value = m.run(text.value, key.value, mode === "decrypt");
    copy.disabled = !result.value;
    $("done").textContent = `✓ Message ${mode}ed`;
    void $("resultBox").offsetWidth;
    $("resultBox").classList.add("success");
  } catch (error) {
    setError(text, error.message);
  }
});

$("clear").addEventListener("click", () => {
  reset(true);
  text.focus();
});

$("clearAll").addEventListener("click", () => {
  reset(false);
  text.focus();
});

const toast = message => {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2200);
};

const fallbackCopy = () => {
  result.focus();
  result.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {}
  toast(ok ? "Copied to clipboard!" : "Press Ctrl+C or ⌘C to copy the selected text.");
};

copy.addEventListener("click", () => {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(result.value).then(() => toast("Copied to clipboard!"), fallbackCopy);
  } else {
    fallbackCopy();
  }
});

const canvas = $("particles");
const ctx = canvas.getContext("2d");
let dots = [];
let frame;

const draw = () => {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = ctx.strokeStyle = "#4BB7F0";
  dots.forEach((d, i) => {
    if (!reduced.matches) {
      d.x = (d.x + d.vx + canvas.width) % canvas.width;
      d.y = (d.y + d.vy + canvas.height) % canvas.height;
    }
    ctx.globalAlpha = 0.7;
    ctx.fillText(d.char, d.x, d.y);
    dots.slice(i + 1).forEach(o => {
      const distance = Math.hypot(d.x - o.x, d.y - o.y);
      if (distance < 130) {
        ctx.globalAlpha = (1 - distance / 130) * 0.4;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(o.x, o.y);
        ctx.stroke();
      }
    });
  });
  if (!reduced.matches) frame = requestAnimationFrame(draw);
};

const resize = () => {
  if ($("welcome").classList.contains("gone")) return;
  cancelAnimationFrame(frame);
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  dots = Array.from({ length: Math.min(90, Math.floor(innerWidth / 14)) }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    vx: Math.random() * 0.5 - 0.25,
    vy: Math.random() * 0.5 - 0.25,
    char: "01AKX·"[Math.floor(Math.random() * 6)]
  }));
  draw();
};

$("start").addEventListener("click", () => {
  $("welcome").classList.add("gone");
  document.body.classList.remove("locked");
  $("app").inert = false;
  $("mainTitle").focus({ preventScroll: true });
  setTimeout(() => cancelAnimationFrame(frame), reduced.matches ? 0 : 1100);
});

addEventListener("resize", resize);
resize();
