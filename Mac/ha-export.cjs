"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var ha_export_exports = {};
__export(ha_export_exports, {
  ENTITY: () => ENTITY,
  HOUSE_ENTITY: () => HOUSE_ENTITY,
  checkedExport: () => checkedExport,
  exportURL: () => exportURL,
  readExport: () => readExport
});
module.exports = __toCommonJS(ha_export_exports);
const ENTITY = "sensor.strommaler_hybel_forbruksmoler_hubel";
const HOUSE_ENTITY = "sensor.tibber_pulse_rypesnaret_4_monthly_net_consumption";
function exportURL(address, cloud = false) {
  const u = new URL(address);
  if (u.username || u.password || u.search || u.hash || u.pathname !== "/" || !["http:", "https:"].includes(u.protocol)) throw Error("Bruk bare Home Assistant-adressen, uten sti eller innloggingsopplysninger.");
  if (cloud && (u.protocol !== "https:" || /^(localhost|127\.|0\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[|.*\.local$)/i.test(u.hostname))) throw Error("Nettversjonen trenger en tilgjengelig HTTPS-adresse. Bruk lokal adresse i Mac-programmet.");
  return new URL("/api/hybelstrom-export", u).href;
}
function checkedExport(x) {
  const number = (n) => typeof n !== "boolean" && n !== null && n !== "" && Number.isFinite(Number(n)) && Number(n) >= 0;
  const month = (m) => typeof m === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
  if (x?.entity_id !== ENTITY || x.unit !== "kWh" || !number(x.current?.kwh) || !month(x.current?.month) || !Number.isFinite(Date.parse(x.observed_at))) throw Error("Eksporten inneholder ikke forventet kWh-sensor.");
  if (Math.abs(Date.now() - Date.parse(x.observed_at)) > 3e5) throw Error("M\xE5leverdien er for gammel, eller klokkeslettene stemmer ikke.");
  if (x.previous !== null && (!number(x.previous?.kwh) || !month(x.previous?.month) || typeof x.previous?.complete !== "boolean")) throw Error("Ugyldig forrige periode.");
  if (x.house !== null && x.house !== void 0 && (x.house.entity_id !== HOUSE_ENTITY || x.house.unit !== "kWh" || !number(x.house.kwh) || x.house.month !== x.current.month)) throw Error("Ugyldig husforbruk.");
  return { house: x.house ? { entity_id: HOUSE_ENTITY, unit: "kWh", month: x.house.month, kwh: Number(x.house.kwh) } : null, entity_id: ENTITY, unit: "kWh", observed_at: x.observed_at, current: { month: x.current.month, kwh: Number(x.current.kwh) }, previous: x.previous ? { month: x.previous.month, kwh: Number(x.previous.kwh), complete: x.previous.complete } : null };
}
async function readExport(address, key, cloud = false) {
  if (!/^[a-f0-9]{64}$/.test(key)) throw Error("Eksportn\xF8kkelen m\xE5 v\xE6re 64 tegn. Ikke bruk et Home Assistant-token.");
  const r = await fetch(exportURL(address, cloud), { headers: { "X-Hybelstrom-Key": key }, redirect: "error", signal: AbortSignal.timeout(12e3) });
  if (r.status === 401) throw Error("Eksportn\xF8kkelen stemmer ikke.");
  if (!r.ok) throw Error("Kunne ikke hente eksporten. Kontroller at eksporttillegget er installert og sensoren er tilgjengelig.");
  const text = await r.text();
  if (text.length > 8192) throw Error("Uventet stor respons.");
  return checkedExport(JSON.parse(text));
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  ENTITY,
  HOUSE_ENTITY,
  checkedExport,
  exportURL,
  readExport
});
