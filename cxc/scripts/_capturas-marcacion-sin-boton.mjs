// Captura de /marcacion en el celular (390 px) con la sesión de Daniel (admin
// atado a la ficha 52). SOLO LECTURA: se aborta todo lo que no sea GET/HEAD y
// `cxc_ultimo_toque` fresco evita que el middleware escriba `last_seen`.
//   BASE=http://127.0.0.1:3111 OUT=~/Downloads/Marcacion-sin-boton.png node --env-file=.env.local …
import { chromium } from "playwright";
import crypto from "node:crypto";

const { BASE, SESSION_SECRET: S, OUT } = process.env;
const U = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
const K = process.env.SUPABASE_SERVICE_ROLE_KEY;
const sb = async (q) => (await fetch(`${U}/rest/v1/${q}`, { headers: { apikey: K, Authorization: `Bearer ${K}` } })).json();
const firmar = (p) => {
  const b = Buffer.from(JSON.stringify(p)).toString("base64url");
  return `${b}.${crypto.createHmac("sha256", S).update(b).digest("base64url")}`;
};

const [u] = await sb("fg_users?select=id,name&name=eq.daniel");
const [ses] = await sb(`user_sessions?select=session_token&revoked=eq.false&user_name=eq.daniel&order=last_seen.desc&limit=1`);
const perms = await sb("role_permissions?select=role,modulos");
const modulos = perms.find((p) => p.role === "admin").modulos;
const cookie = firmar({ authenticated: true, role: "admin", userId: u.id, userName: "daniel", modules: modulos, sessionToken: ses.session_token });

const br = await chromium.launch({ channel: "chromium" });
const ctx = await br.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
});
await ctx.addCookies([
  { name: "cxc_session", value: cookie, domain: "127.0.0.1", path: "/" },
  { name: "cxc_ultimo_toque", value: String(Date.now()), domain: "127.0.0.1", path: "/" },
]);
const pg = await ctx.newPage();
await pg.route("**/*", (r) => (["GET", "HEAD"].includes(r.request().method()) ? r.continue() : r.abort()));
await pg.goto(BASE + "/marcacion" + (process.env.RUTA_EXTRA || ""), { waitUntil: "networkidle", timeout: 180000 }).catch((e) => console.log("goto:", e.message));
await pg.waitForTimeout(2500);
const texto = await pg.evaluate(() => document.body.innerText);
console.log("MARCAR_VISIBLE", /Marcar (entrada|salida)/.test(texto), "| DEL_DIA", texto.includes("Marcaciones del día"));
await pg.screenshot({ path: OUT, fullPage: process.env.FULL === "1" });
await br.close();
