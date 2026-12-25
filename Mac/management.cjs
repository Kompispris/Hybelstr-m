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

// kildekode/lib/rental-management.ts
var rental_management_exports = {};
__export(rental_management_exports, {
  MAX_BILL_BYTES: () => MAX_BILL_BYTES,
  addPayment: () => addPayment,
  billMoney: () => billMoney,
  billType: () => billType,
  billedRent: () => billedRent,
  cents: () => cents,
  consumptionWarnings: () => consumptionWarnings,
  createManualInvoice: () => createManualInvoice,
  deleteReadingRecord: () => deleteReadingRecord,
  issueRecurring: () => issueRecurring,
  leaseRent: () => leaseRent,
  monthPeriod: () => monthPeriod,
  normalizeData: () => normalizeData,
  osloToday: () => osloToday,
  outstanding: () => outstanding,
  reconcileBillConsumption: () => reconcileBillConsumption,
  recordDelivery: () => recordDelivery,
  recurringDrafts: () => recurringDrafts,
  restoreReadingRecord: () => restoreReadingRecord,
  reversePayment: () => reversePayment,
  suggestedBillAmount: () => suggestedBillAmount,
  suggestedBillConsumption: () => suggestedBillConsumption,
  supplierReading: () => supplierReading,
  validateCustomer: () => validateCustomer,
  validateManagementData: () => validateManagementData
});
module.exports = __toCommonJS(rental_management_exports);

// kildekode/lib/supplier-bills.ts
var MAX_BILL_BYTES = 8 * 1024 * 1024;
function billType(bytes) {
  if (bytes.length < 8 || bytes.length > MAX_BILL_BYTES) throw Error("Velg PDF, PNG eller JPEG p\xE5 maks 8 MB.");
  if (new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-") return { mime: "application/pdf", ext: "pdf" };
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((x, i) => bytes[i] === x)) return { mime: "image/png", ext: "png" };
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return { mime: "image/jpeg", ext: "jpg" };
  throw Error("Filen m\xE5 v\xE6re en PDF, PNG eller JPEG.");
}
function billMoney(value) {
  const cleaned = typeof value === "string" ? value.replace(/[−–]/g, "-").replace(/[\s\u00a0]/g, "").replace(",", ".") : value;
  const n = typeof cleaned === "string" ? Number(cleaned.endsWith("-") ? "-" + cleaned.slice(0, -1) : cleaned) : cleaned;
  if (value === "" || value == null || !Number.isFinite(n) || Math.abs(n) > 1e7 || Math.abs(n * 100 - Math.round(n * 100)) > 1e-5) throw Error("Kontroller fakturabel\xF8pet. Bruk kroner med maks to desimaler.");
  return Math.round(n * 100);
}
function suggestedBillAmount(text) {
  const lines = text.replace(/[−–]/g, "-").split(/\r?\n/).map((x) => x.trim()).filter(Boolean), found = [];
  for (let i = 0; i < lines.length; i++) {
    const match = /(?:totalt?\s+(?:å|a)\s+betale|beløp\s+(?:å|a)\s+betale|(?:å|a)\s+betale|til\s+betaling|sum\s+(?:å|a)\s+betale|fakturabeløp|(?:beløp\s+)?til\s+gode)\s*[:(]?/i.exec(lines[i]);
    if (!match) continue;
    const tail = lines[i].slice(match.index + match[0].length), source = tail.match(/\d/) ? tail : lines[i + 1] || "";
    const amounts = source.match(/(?:-\s*)?(?:\d{1,3}(?:[ .\u00a0]\d{3})+|\d+)[,.]\d{2}(?!\d)-?/g) || [];
    if (amounts.length === 1) {
      const normalized = amounts[0].includes(",") ? amounts[0].replace(/\./g, "") : amounts[0];
      try {
        const amount = billMoney(normalized);
        found.push(/til\s+gode/i.test(match[0]) ? -Math.abs(amount) : amount);
      } catch {
      }
    }
  }
  const unique = [...new Set(found)];
  if (unique.length === 2 && unique.includes(0) && unique.some((x) => x < 0)) return unique.find((x) => x < 0) / 100;
  return unique.length === 1 ? unique[0] / 100 : null;
}
function supplierReading(input) {
  const bills = input.supplierBills;
  if (!bills || !bills.electricity?.file?.id || !bills.grid?.file?.id) throw Error("Last opp b\xE5de str\xF8mfaktura og nettleiefaktura.");
  if (!bills.confirmed) throw Error("Bekreft at bel\xF8p og fakturaperiode er kontrollert.");
  if (bills.electricity.file.id === bills.grid.file.id) throw Error("Samme fil er valgt to ganger. Bruk separate fakturaer for str\xF8m og nettleie.");
  for (const b of [bills.electricity, bills.grid]) if (!/^[a-f0-9]{64}$/.test(b.file.id) || typeof b.file.name !== "string" || b.file.name.length > 180) throw Error("Ugyldig fakturavedlegg.");
  const electric = billMoney(bills.electricity.amount), grid = billMoney(bills.grid.amount), cost = (electric + grid) / 100;
  if (cost < 0) throw Error("Samlet fakturagrunnlag kan ikke v\xE6re negativt.");
  const kwh = Number(input.kwh), house = Number(input.house);
  if (!input.customerId || !/^\d{4}-(0[1-9]|1[0-2])$/.test(input.month) || input.kwh === "" || input.house === "" || ![kwh, house].every(Number.isFinite) || kwh < 0 || house <= 0 || kwh > house) throw Error("Legg inn m\xE5ned og gyldig kWh for hybelen og hele huset. Hybelens forbruk kan ikke overstige husets.");
  return { ...input, kwh, house, cost, supplierBills: { ...bills, electricity: { ...bills.electricity, amount: electric / 100 }, grid: { ...bills.grid, amount: grid / 100 } } };
}

// kildekode/lib/bill-consumption.ts
function suggestedBillConsumption(text) {
  const lines = text.split(/\r?\n/).map((x) => x.trim()).filter(Boolean), found = [];
  const number = "(?:\\d{1,3}(?:[ \\u00a0]\\d{3})+|\\d+)(?:[.,]\\d+)?";
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/årsforbruk|årsestimat|antatt|fjor|forrige år|norgespris|strømstøtte|energiledd|natt og helg|hverdag/i.test(line)) continue;
    const context = line + " " + (lines[i - 1] || "");
    if (!/strømforbruk|total(?:t)?(?:\s+forbruk)?|samlet(?:\s+forbruk)?|målt forbruk|energi\b|periodens forbruk|forbruk(?:\s*\(kwh\))?\s*[:=]/i.test(context)) continue;
    const matches = [...line.matchAll(new RegExp("(" + number + ")\\s*kW[ht]\\b", "gi"))];
    if (matches.length === 1) {
      const n = Number(matches[0][1].replace(/[\s\u00a0]/g, "").replace(",", "."));
      if (Number.isFinite(n) && n >= 0 && n <= 1e7) found.push(n);
    }
    if (!matches.length) {
      const m = new RegExp("(?:total(?:t)?\\s+forbruk|str\xF8mforbruk|periodens forbruk|forbruk)\\s*\\(kW[ht]\\)\\s*[:=]?\\s*(" + number + ")", "i").exec(line);
      if (m) found.push(Number(m[1].replace(/[\s\u00a0]/g, "").replace(",", ".")));
    }
  }
  const unique = [...new Set(found)];
  return unique.length === 1 ? unique[0] : null;
}
function reconcileBillConsumption(bills) {
  const values = [bills.electricity?.kwh, bills.grid?.kwh].filter((x) => typeof x === "number" && Number.isFinite(x) && x >= 0);
  if (!values.length) return { kwh: null, conflict: false };
  if (Math.max(...values) - Math.min(...values) > 0.010001) return { kwh: null, conflict: true };
  const precise = [...values].sort((a, b) => (String(b).split(".")[1]?.length || 0) - (String(a).split(".")[1]?.length || 0));
  return { kwh: precise[0], conflict: false };
}

// kildekode/lib/invoice-deletion.ts
var isDeletedInvoice = (i) => Boolean(i.deletedAt) || i.status === "deleted";
var activeInvoices = (invoices) => invoices.filter((i) => !isDeletedInvoice(i));

// kildekode/lib/invoice-dates.ts
function validInvoiceDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = /* @__PURE__ */ new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
function assertInvoiceDates(date, due) {
  if (!validInvoiceDate(date) || !validInvoiceDate(due)) throw Error("Fyll inn gyldig fakturadato og forfallsdato.");
  if (due < date) throw Error("Forfallsdato kan ikke v\xE6re f\xF8r fakturadato.");
}

// kildekode/lib/invoice-amounts.ts
function newInvoiceAmounts(reading, rentValue = 0) {
  const rent = rentValue === "" || rentValue === void 0 ? 0 : Number(rentValue);
  if (!Number.isFinite(rent) || rent < 0 || rent > 1e7 || Math.abs(rent * 100 - Math.round(rent * 100)) > 1e-5) throw Error("Husleie m\xE5 v\xE6re et positivt bel\xF8p med maks to desimaler, eller 0.");
  const electricityTotal = Math.round(Number(reading.kwh) * Number(reading.cost) / Number(reading.house) * 100) / 100;
  if (!Number.isFinite(electricityTotal) || electricityTotal < 0) throw Error("Ugyldig str\xF8mgrunnlag.");
  return { electricityTotal, rent, total: (Math.round(electricityTotal * 100) + Math.round(rent * 100)) / 100 };
}

// kildekode/lib/invoice-batch.ts
function createInvoiceBatch(data, r, c, options, id = () => crypto.randomUUID()) {
  assertInvoiceDates(options.date, options.due);
  const rentOnly = options.mode === "rent" || String(r.id).startsWith("rent:");
  const s = data.settings, amounts = newInvoiceAmounts(rentOnly ? { kwh: 0, cost: 0, house: 1 } : r, options.mode === "electricity" ? 0 : options.rent ?? s.rent ?? 0);
  const monthInvoices = activeInvoices(data.invoices).filter((i) => i.customer.id === c.id && i.month === r.month);
  if (!rentOnly && monthInvoices.some((i) => i.kind !== "rent")) throw Error("Str\xF8m for denne kunden og m\xE5neden er allerede fakturert.");
  if (amounts.rent > 0 && monthInvoices.some((i) => i.kind === "rent" || Number(i.rent) > 0)) throw Error("Husleie for denne kunden og m\xE5neden er allerede fakturert.");
  const split = options.mode === "separate" && amounts.rent > 0;
  const count = split ? 2 : 1, next = Number(s.next);
  if (!Number.isSafeInteger(next) || next < 1 || !Number.isSafeInteger(next + count)) throw Error("Neste fakturanummer er ugyldig.");
  const numbers = Array.from({ length: count }, (_, n) => String(next + n).padStart(5, "0"));
  if (numbers.some((number) => data.invoices.some((i) => i.number === number))) throw Error("Fakturanummeret er brukt. Endre neste nummer under Min info.");
  const base = { ...!rentOnly && r.supplierBills ? { supplierBills: structuredClone(r.supplierBills) } : {}, status: "unsent", readingId: rentOnly ? "rent:" + c.id + ":" + r.month : r.id, customer: { ...c }, sender: { ...s }, date: options.date, due: options.due, month: r.month, kwh: rentOnly ? 0 : r.kwh, house: rentOnly ? 1 : r.house, cost: rentOnly ? 0 : r.cost, rate: rentOnly ? 0 : r.cost / r.house };
  const invoices = split ? [
    { ...base, id: id(), number: numbers[0], kind: "electricity", electricityTotal: amounts.electricityTotal, rent: 0, total: amounts.electricityTotal },
    { ...base, id: id(), number: numbers[1], kind: "rent", electricityTotal: 0, rent: amounts.rent, total: amounts.rent }
  ] : [{ ...base, id: id(), number: numbers[0], kind: rentOnly ? "rent" : amounts.rent > 0 ? "combined" : "electricity", ...amounts }];
  return { invoices, next: next + count };
}

// kildekode/lib/reading-deletion.ts
function deleteReadingRecord(data, id) {
  const reading = data.readings.find((r) => r.id === id);
  if (!reading) throw Error("Fant ikke forbruksregistreringen.");
  return { ...data, readings: data.readings.filter((r) => r.id !== id), deletedReadings: [...data.deletedReadings || [], { ...reading, deletedAt: (/* @__PURE__ */ new Date()).toISOString() }] };
}
function restoreReadingRecord(data, id) {
  const reading = (data.deletedReadings || []).find((r) => r.id === id);
  if (!reading) throw Error("Fant ikke den slettede registreringen.");
  if (data.readings.some((r) => r.id === id || r.customerId === reading.customerId && r.month === reading.month)) throw Error("Kunden har allerede en registrering for denne m\xE5neden. Slett den nye registreringen f\xF8r du gjenoppretter den gamle.");
  const { deletedAt, ...restored } = reading;
  return { ...data, readings: [...data.readings, restored], deletedReadings: data.deletedReadings.filter((r) => r.id !== id) };
}

// kildekode/lib/rental-management.ts
var osloToday = () => (/* @__PURE__ */ new Date()).toLocaleDateString("sv-SE", { timeZone: "Europe/Oslo" });
var cents = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 1e7 || Math.abs(n * 100 - Math.round(n * 100)) > 1e-5) throw Error("Bel\xF8pet m\xE5 v\xE6re 0\u201310 000 000 kr med maks to desimaler.");
  return Math.round(n * 100);
};
function normalizeData(data) {
  return { ...data, schemaVersion: 2, drafts: data.drafts || [], deletedReadings: data.deletedReadings || [], settings: { ...data.settings }, customers: data.customers || [], readings: data.readings || [], invoices: data.invoices || [] };
}
function validateCustomer(c) {
  if (!String(c.name || "").trim()) throw Error("Fyll inn kundens navn.");
  for (const k of ["leaseStart", "leaseEnd"]) if (c[k] && !validInvoiceDate(c[k])) throw Error("Leieperioden m\xE5 ha gyldige datoer.");
  if (c.leaseStart && c.leaseEnd && c.leaseEnd < c.leaseStart) throw Error("Sluttdato kan ikke v\xE6re f\xF8r startdato.");
  if (c.monthlyRent !== "" && c.monthlyRent != null) cents(c.monthlyRent);
}
function monthPeriod(month) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw Error("Ugyldig m\xE5ned.");
  const [year, m] = month.split("-").map(Number), days = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return { start: month + "-01", end: month + "-" + String(days).padStart(2, "0"), days };
}
function leaseRent(c, month, settings) {
  const period = monthPeriod(month), start = c.leaseStart && c.leaseStart > period.start ? c.leaseStart : period.start, end = c.leaseEnd && c.leaseEnd < period.end ? c.leaseEnd : period.end;
  const days = end < start ? 0 : Math.round((Date.parse(end) - Date.parse(start)) / 864e5) + 1;
  const full = cents(c.monthlyRent === "" || c.monthlyRent == null ? settings.rent || 0 : c.monthlyRent);
  return { amount: Math.round(full * days / period.days) / 100, days, totalDays: period.days, start, end, full: full / 100 };
}
function billedRent(data, customerId, month) {
  return activeInvoices(data.invoices).filter((i) => i.customer.id === customerId && i.month === month).reduce((a, i) => a + cents(i.rent || 0), 0) / 100;
}
function createManualInvoice(data, options) {
  if (!["electricity", "rent", "combined", "separate"].includes(options.mode)) throw Error("Velg hva fakturaen skal inneholde.");
  const c = data.customers.find((x) => x.id === options.customerId);
  if (!c) throw Error("Velg kunde.");
  validateCustomer(c);
  monthPeriod(options.month);
  if (!c.address || !c.email || !data.settings.name || !data.settings.address || !data.settings.email || !data.settings.account) throw Error("Fyll inn kundeopplysninger og Min info f\xF8r fakturering.");
  const period = leaseRent(c, options.month, data.settings), rent = options.mode === "electricity" ? 0 : options.rent ?? Math.max(0, period.amount - billedRent(data, c.id, options.month));
  if (options.mode === "rent" && (!period.days || cents(rent) <= 0)) throw Error("Kontroller husleiebel\xF8p og leieperiode.");
  const reading = options.mode === "rent" ? { id: "rent:" + c.id + ":" + options.month, customerId: c.id, month: options.month, kwh: 0, house: 1, cost: 0 } : data.readings.find((r) => r.customerId === c.id && r.month === options.month);
  if (!reading) throw Error("Registrer str\xF8mforbruk og fakturagrunnlag for denne m\xE5neden f\xF8rst.");
  const batch = createInvoiceBatch(data, reading, c, { ...options, rent });
  const invoices = batch.invoices.map((i) => ({ ...i, ...i.rent > 0 ? { leasePeriod: period } : {} }));
  return { data: { ...data, invoices: [...invoices, ...data.invoices], settings: { ...data.settings, next: batch.next } }, invoices };
}
function outstanding(i) {
  const paid = (i.payments || []).filter((p) => !p.reversedAt).reduce((n, p) => n + cents(p.amount), 0);
  const total = cents(i.total);
  return { paid: paid / 100, remaining: Math.max(0, total - paid) / 100, state: paid >= total ? "Betalt" : paid > 0 ? "Delbetalt" : "Ubetalt" };
}
function addPayment(data, id, input) {
  const invoice = activeInvoices(data.invoices).find((i) => i.id === id);
  if (!invoice) throw Error("Fant ikke fakturaen.");
  const amount = cents(input.amount);
  if (!amount || amount > cents(outstanding(invoice).remaining)) throw Error("Betalingen m\xE5 v\xE6re st\xF8rre enn 0 og kan ikke overstige restbel\xF8pet.");
  if (!validInvoiceDate(input.date) || input.date > osloToday()) throw Error("Betalingsdatoen m\xE5 v\xE6re gyldig og kan ikke v\xE6re i fremtiden.");
  const payment = { id: crypto.randomUUID(), amount: amount / 100, date: input.date, note: String(input.note || "").slice(0, 200), createdAt: (/* @__PURE__ */ new Date()).toISOString() };
  return { ...data, invoices: data.invoices.map((i) => i.id === id ? { ...i, payments: [...i.payments || [], payment] } : i) };
}
function reversePayment(data, id, paymentId) {
  return { ...data, invoices: data.invoices.map((i) => i.id === id ? { ...i, payments: (i.payments || []).map((p) => p.id === paymentId ? { ...p, reversedAt: (/* @__PURE__ */ new Date()).toISOString() } : p) } : i) };
}
function recordDelivery(data, id, kind, method, note = "") {
  if (!["prepared", "sent", "reminderPrepared", "reminderSent"].includes(kind) || !["Outlook", "E-postutkast", "Annet"].includes(method)) throw Error("Ugyldig utsendingsregistrering.");
  const event = { id: crypto.randomUUID(), kind, method, note: note.slice(0, 200), at: (/* @__PURE__ */ new Date()).toISOString() };
  return { ...data, invoices: data.invoices.map((i) => i.id === id ? { ...i, ...kind === "sent" ? { status: "sent", sentAt: event.at } : {}, deliveryHistory: [...i.deliveryHistory || [], event] } : i) };
}
function recurringDrafts(data, month) {
  data = normalizeData(data);
  monthPeriod(month);
  const drafts = [...data.drafts];
  for (const c of data.customers) {
    const rent = leaseRent(c, month, data.settings);
    if (c.recurring === false || rent.amount <= 0 || billedRent(data, c.id, month) >= rent.amount || drafts.some((d) => d.customerId === c.id && d.month === month)) continue;
    drafts.push({ id: crypto.randomUUID(), customerId: c.id, month, createdAt: (/* @__PURE__ */ new Date()).toISOString(), state: "pending" });
  }
  return { ...data, drafts };
}
function issueRecurring(data, draft, options) {
  const c = data.customers.find((x) => x.id === draft.customerId);
  if (!c) throw Error("Fant ikke kunden.");
  validateCustomer(c);
  if (!c.address || !c.email || !data.settings.name || !data.settings.address || !data.settings.email || !data.settings.account) throw Error("Fyll inn kundeopplysninger og Min info f\xF8r fakturering.");
  assertInvoiceDates(options.date, options.due);
  const rent = Math.max(0, leaseRent(c, draft.month, data.settings).amount - billedRent(data, c.id, draft.month));
  if (!rent) throw Error("Husleien for denne m\xE5neden er allerede fakturert eller leieperioden er avsluttet.");
  const reading = data.readings.find((r2) => r2.customerId === c.id && r2.month === draft.month);
  if (options.includeElectricity && (!reading || activeInvoices(data.invoices).some((i) => i.readingId === reading.id))) throw Error("Registrer str\xF8m f\xF8rst, eller velg bare husleie.");
  const r = options.includeElectricity ? reading : { id: "rent:" + c.id + ":" + draft.month, customerId: c.id, month: draft.month, kwh: 0, house: 1, cost: 0 };
  const batch = createInvoiceBatch(data, r, c, { ...options, rent, mode: options.includeElectricity ? options.mode : "combined" });
  const invoices = batch.invoices.map((i) => ({ ...i, ...!options.includeElectricity ? { kind: "rent" } : {}, leasePeriod: { ...leaseRent(c, draft.month, data.settings) } }));
  return { ...data, invoices: [...invoices, ...data.invoices], settings: { ...data.settings, next: batch.next }, drafts: data.drafts.map((d) => d.id === draft.id ? { ...d, state: "issued", invoiceIds: invoices.map((i) => i.id) } : d) };
}
function consumptionWarnings(data, month) {
  const warnings = [];
  monthPeriod(month);
  for (const c of data.customers) {
    if (!leaseRent(c, month, data.settings).days) continue;
    const r = data.readings.find((r2) => r2.customerId === c.id && r2.month === month);
    if (!r) {
      warnings.push({ customerId: c.id, month, message: c.name + ": mangler m\xE5ling for " + month });
      continue;
    }
    const previous = data.readings.filter((x) => x.customerId === c.id && x.month < month).sort((a, b) => b.month.localeCompare(a.month)).slice(0, 3);
    if (previous.length) {
      const average = previous.reduce((n, x) => n + x.kwh, 0) / previous.length;
      if (r.kwh > average * 1.5 && r.kwh - average >= 50) warnings.push({ customerId: c.id, month, message: c.name + ": " + Math.round((r.kwh / Math.max(1, average) - 1) * 100) + " % h\xF8yere forbruk enn snittet av de " + previous.length + " foreg\xE5ende m\xE5lingene." });
    }
  }
  return warnings;
}
function validateManagementData(data) {
  if (!data || !Array.isArray(data.customers) || !Array.isArray(data.invoices) || !Array.isArray(data.readings) || !data.settings) throw Error("Ugyldig sikkerhetskopi.");
  for (const c of data.customers) validateCustomer(c);
  if (data.settings.rent != null) cents(data.settings.rent);
  if (data.settings.days != null && (!Number.isInteger(Number(data.settings.days)) || Number(data.settings.days) < 1 || Number(data.settings.days) > 365)) throw Error("Betalingsfrist m\xE5 v\xE6re 1\u2013365 dager.");
  if (data.settings.next != null && (!Number.isSafeInteger(Number(data.settings.next)) || Number(data.settings.next) < 1)) throw Error("Neste fakturanummer m\xE5 v\xE6re et positivt heltall.");
  if (data.deletedReadings !== void 0 && !Array.isArray(data.deletedReadings)) throw Error("Ugyldige slettede registreringer.");
  for (const r of [...data.readings, ...data.deletedReadings || []]) if (!r.id || !r.customerId || !/^\d{4}-(0[1-9]|1[0-2])$/.test(r.month) || ![r.kwh, r.house, r.cost].every(Number.isFinite) || r.kwh < 0 || r.house <= 0 || r.cost < 0 || r.kwh > r.house) throw Error("Ugyldig forbruksregistrering.");
  for (const r of [...data.readings, ...data.deletedReadings || []]) if (r.supplierBills) {
    const checked = supplierReading(r);
    if (checked.cost !== r.cost) throw Error("Fakturagrunnlaget stemmer ikke med str\xF8m og nettleie.");
  }
  for (const i of data.invoices) {
    cents(i.total);
    for (const p of i.payments || []) {
      if (!p.id || !validInvoiceDate(p.date)) throw Error("Ugyldig betalingsregistrering.");
      cents(p.amount);
    }
    if ((i.payments || []).filter((p) => !p.reversedAt).reduce((n, p) => n + cents(p.amount), 0) > cents(i.total)) throw Error("Innbetalinger overstiger fakturabel\xF8pet.");
  }
  if (data.drafts !== void 0 && !Array.isArray(data.drafts)) throw Error("Ugyldige fakturautkast.");
  return normalizeData(data);
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  MAX_BILL_BYTES,
  addPayment,
  billMoney,
  billType,
  billedRent,
  cents,
  consumptionWarnings,
  createManualInvoice,
  deleteReadingRecord,
  issueRecurring,
  leaseRent,
  monthPeriod,
  normalizeData,
  osloToday,
  outstanding,
  reconcileBillConsumption,
  recordDelivery,
  recurringDrafts,
  restoreReadingRecord,
  reversePayment,
  suggestedBillAmount,
  suggestedBillConsumption,
  supplierReading,
  validateCustomer,
  validateManagementData
});
