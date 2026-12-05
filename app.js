'use strict';
// Sömnlabbet – the content. core.js (stations, stars, sound, quiz, result) stays as it is.
// Times are minutes after midnight of the evening's day: 22:30 = 1350, 06:45 next morning = 1845.

const clock = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const dur = (m) => { m = Math.round(m); const h = Math.floor(m / 60); const r = m % 60; return r ? `${h} h ${r} min` : `${h} h`; };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; };
// font size in SVG units so that text is about `px` pixels on screen, whatever the chart's width
const fsz = (svg, px) => { const w = svg.getBoundingClientRect().width || 640; return Math.max(px, Math.round(px * 640 / Math.max(280, w))); };
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

// ---------- the evening model (deliberately simple) ----------
const ACTS = {
  laxor: { name: 'Läxor', icon: '📚' },
  traning: { name: 'Träning', icon: '🏃' },
  gaming: { name: 'Gaming', icon: '🎮', screen: true },
  serie: { name: 'Serie', icon: '📺', screen: true },
  middag: { name: 'Middag', icon: '🍝' },
  barnvakt: { name: 'Barnvakt', icon: '🧸' },
  skola: { name: 'Skola', icon: '🏫' },
  energi: { name: 'Energidryck 25 cl', short: 'Energi 25 cl', icon: '🥤', mg: 80 },
  stor: { name: 'Energidryck 35,5 cl', short: 'Energi 35 cl', icon: '🥫', mg: 200 },
};
const SLOTS = [15, 16, 17, 18, 19, 20, 21, 22, 23];
const NEED = 9 * 60;

// ev: { slots: {hour: act}, bed, wake, phone, half }
function model(ev) {
  const items = Object.entries(ev.slots).map(([h, a]) => ({ h: +h, a }));
  const lastEnd = Math.max(0, ...items.filter((i) => !ACTS[i.a].mg).map((i) => (i.h + 1) * 60));
  const bed = Math.max(ev.bed, lastEnd);
  const pushed = bed > ev.bed;
  const reasons = []; let lat = 15;
  // caffeine: halved every `half` hours; drunk in the middle of its hour
  let mg = 0;
  for (const i of items) if (ACTS[i.a].mg) { const t = bed - (i.h * 60 + 30); mg += t > 0 ? ACTS[i.a].mg * 0.5 ** (t / 60 / ev.half) : ACTS[i.a].mg; }
  if (mg >= 3) { const add = Math.min(50, Math.round(mg / 3)); lat += add; reasons.push([add, `koffein kvar: ca ${Math.round(mg)} mg`]); }
  const lastHour = (i) => (i.h + 1) * 60 > bed - 60;
  if (items.some((i) => ACTS[i.a].screen && lastHour(i))) { lat += 15; reasons.push([15, 'skärm och spänning sista timmen']); }
  const tr = items.filter((i) => i.a === 'traning');
  if (tr.some(lastHour)) { lat += 10; reasons.push([10, 'hård träning sista timmen – kroppen är på högvarv']); }
  else if (tr.length) { lat -= 5; reasons.push([-5, 'träning mer än en timme före läggdags – lättare att bli trött']); }
  if (items.some((i) => i.a === 'laxor' && lastHour(i))) { lat += 10; reasons.push([10, 'läxor sista timmen – tankarna snurrar']); }
  if (bed < 1320) { const add = Math.round((1320 - bed) / 2); lat += add; reasons.push([add, 'tidig läggdags – kroppen är inte sömnig än (melatoninet kommer senare hos många tonåringar)']); }
  let out = bed;
  if (ev.phone) { out += 20; lat += 10; reasons.push([30, 'mobilen i sängen: ”ett klipp till” (20 min) + ljus och spänning (10 min)']); }
  const asleep = out + lat; const sleep = ev.wake - asleep;
  return { bed, pushed, out, lat, asleep, sleep, mg, reasons };
}

// ---------- the timeline (stations 1 and 5) ----------
// opts: { palette: [acts], editable, locked: {hour: true}, onChange, showPhone, wakeText }
function timeline(tlBox, sideBox, ev, opts) {
  let sel = null; let drag = null;
  tlBox.innerHTML = ''; sideBox.innerHTML = '';
  const pal = document.createElement('div'); pal.className = 'palette'; pal.setAttribute('role', 'group'); pal.setAttribute('aria-label', 'Aktiviteter att lägga in');
  const hint = document.createElement('p'); hint.className = 'fine tlhint';
  hint.textContent = 'Tryck på en aktivitet och sedan på en tid – eller dra den dit. Tryck på något i kvällen för att ta bort det.';
  const list = document.createElement('div'); list.className = 'tl';
  const ctrl = document.createElement('div'); ctrl.className = 'tlctrl';
  ctrl.innerHTML = `<label>Läggdags <output></output><input type="range" min="1260" max="1440" step="15"></label>`
    + (opts.showPhone !== false ? '<button type="button" class="pill phone" aria-pressed="false">📱 Mobilen med i sängen</button>' : '');
  const out = document.createElement('div'); out.className = 'model'; out.setAttribute('aria-live', 'polite');
  const mini = document.createElement('div'); mini.className = 'mini'; mini.setAttribute('aria-hidden', 'true');
  if (opts.editable) { tlBox.append(hint, pal); }
  tlBox.append(list, mini);
  sideBox.append(ctrl, out);
  const bedIn = ctrl.querySelector('input'); const bedOut = ctrl.querySelector('output'); const phoneB = ctrl.querySelector('.phone');
  bedIn.disabled = !opts.editable; if (phoneB) phoneB.disabled = !opts.editable;
  if (!opts.editable) ctrl.classList.add('ro');

  for (const a of opts.palette || []) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.dataset.a = a;
    b.innerHTML = `<span aria-hidden="true">${ACTS[a].icon}</span> ${ACTS[a].short || ACTS[a].name}`;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => { if (drag?.moved) return; sel = sel === a ? null : a; paint(); });
    b.addEventListener('pointerdown', (e) => startDrag(e, a));
    pal.append(b);
  }
  function startDrag(e, a) {
    if (!opts.editable) return;
    drag = { a, x: e.clientX, y: e.clientY, moved: false, ghost: null, id: e.pointerId };
    const move = (m) => {
      if (!drag) return;
      if (!drag.moved && Math.hypot(m.clientX - drag.x, m.clientY - drag.y) > 8) {
        drag.moved = true; drag.ghost = document.createElement('div'); drag.ghost.className = 'ghost'; drag.ghost.textContent = `${ACTS[a].icon} ${ACTS[a].short || ACTS[a].name}`; document.body.append(drag.ghost);
      }
      if (drag.moved) { drag.ghost.style.left = m.clientX + 'px'; drag.ghost.style.top = m.clientY + 'px'; m.preventDefault(); }
    };
    const up = (u) => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      if (drag?.moved) {
        drag.ghost.remove();
        const t = document.elementFromPoint(u.clientX, u.clientY)?.closest('.slot');
        if (t) place(+t.dataset.h, a);
        setTimeout(() => { drag = null; }, 0);
      } else drag = null;
    };
    addEventListener('pointermove', move, { passive: false }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  function place(h, a) {
    if (!opts.editable || opts.locked?.[h] || h * 60 >= 1440) return;
    ev.slots[h] = a; sel = null; changed();
  }
  for (const h of SLOTS) {
    const row = document.createElement('div'); row.className = 'tlrow';
    const t = document.createElement('span'); t.className = 't'; t.textContent = `${h}:00`;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'slot'; b.dataset.h = h;
    b.addEventListener('click', () => {
      if (!opts.editable || opts.locked?.[h]) return;
      if (sel) place(h, sel);
      else if (ev.slots[h]) { delete ev.slots[h]; changed(); }
    });
    row.append(t, b); list.append(row);
  }
  bedIn.addEventListener('input', () => { ev.bed = +bedIn.value; changed(); });
  phoneB?.addEventListener('click', () => { ev.phone = !ev.phone; changed(); });
  function changed() { paint(); opts.onChange?.(); }
  function paint() {
    const m = model(ev);
    pal.querySelectorAll('.chip').forEach((c) => { c.setAttribute('aria-pressed', String(c.dataset.a === sel)); });
    list.classList.toggle('picking', !!sel);
    list.querySelectorAll('.slot').forEach((b) => {
      const h = +b.dataset.h; const a = ev.slots[h]; const asleep = h * 60 >= m.out;
      b.className = 'slot' + (a ? ' full' : '') + (opts.locked?.[h] ? ' locked' : '') + (asleep && !a ? ' night' : '') + (b.dataset.flash ? ' flash' : '');
      b.innerHTML = a ? `<span aria-hidden="true">${ACTS[a].icon}</span> ${ACTS[a].name}${opts.locked?.[h] ? ' <small>(fast)</small>' : ''}` : (asleep ? '<small>sover 💤</small>' : '<small>ledigt</small>');
      b.setAttribute('aria-label', `${h}:00 – ${a ? ACTS[a].name + (opts.locked?.[h] ? ', fast' : (opts.editable ? ', tryck för att ta bort' : '')) : (sel ? 'lägg ' + ACTS[sel].name + ' här' : 'ledigt')}`);
    });
    bedIn.value = ev.bed; bedOut.textContent = clock(ev.bed); bedIn.setAttribute('aria-valuetext', clock(ev.bed));
    if (phoneB) { phoneB.setAttribute('aria-pressed', String(ev.phone)); phoneB.textContent = ev.phone ? '📱 Mobilen med i sängen: ja' : '📵 Mobilen med i sängen: nej'; }
    mini.innerHTML = `🛏 ${clock(m.out)} · 💤 somnar ${clock(m.asleep)} · <b>${dur(m.sleep)}</b> sömn`;
    const pct = Math.max(0, Math.min(1, m.sleep / (11 * 60)));
    const ok = m.sleep >= 8 * 60;
    out.innerHTML = `<div class="mrow"><span>Släcker</span><b>${clock(m.out)}</b></div>`
      + `<div class="mrow"><span>Somnar ca</span><b>${clock(m.asleep)}</b> <small>(${m.lat} min)</small></div>`
      + `<div class="mrow"><span>Vaknar</span><b>${clock(ev.wake)}</b></div>`
      + `<div class="sleepbar" role="img" aria-label="Sömn ${dur(m.sleep)}, behov 8 till 10 timmar"><i style="width:${pct * 100}%"></i><em style="left:${8 / 11 * 100}%;width:${2 / 11 * 100}%"></em></div>`
      + `<p class="sleepline ${ok ? 'good' : 'low'}">${ok ? '✔' : '⚠'} Sömn: <b>${dur(m.sleep)}</b> <small>(de flesta tonåringar behöver 8–10 h)</small></p>`
      + (m.pushed ? '<p class="fine">Du kan inte lägga dig förrän sista aktiviteten är slut – läggdags flyttas.</p>' : '')
      + (m.reasons.length ? '<ul class="reasons">' + m.reasons.map(([n, t]) => `<li><b>${n > 0 ? '+' : '−'}${Math.abs(n)} min</b> ${t}</li>`).join('') + '</ul>' : '<p class="fine">Inget i kvällen som skjuter upp sömnen i modellen.</p>')
      + '<p class="fine model-note">Förenklad modell – riktiga kroppar varierar.</p>';
    return m;
  }
  paint();
  return { paint, flash(h) { const b = list.querySelector(`[data-h="${h}"]`); if (b) { b.dataset.flash = 1; setTimeout(() => { delete b.dataset.flash; if (b.isConnected) paint(); }, 1600); } paint(); } };
}

const dotsUI = (el, n) => ({ set(res) { el.innerHTML = Array.from({ length: n }, (_, i) => `<span class="${res[i] === true ? 'y' : res[i] === false ? 'n' : ''}">${res[i] === true ? '✔' : res[i] === false ? '✘' : ''}</span>`).join(''); } });

// ---------- the quiz bank: [question, right, wrong, wrong, wrong, explanation] ----------
const BANK = [
  ['Hur mycket sover de flesta från 13 år per dygn, enligt 1177?', '8–10 timmar', '6–7 timmar', '5–6 timmar', '11–12 timmar', 'De flesta från 13 år sover 8–10 timmar, och en del behöver mer i puberteten.'],
  ['Vad heter hormonet som gör dig sömnig på kvällen?', 'Melatonin', 'Adrenalin', 'Insulin', 'Testosteron', 'Melatonin utsöndras när det blir mörkt och signalerar till kroppen att det är natt.'],
  ['Varför blir många tonåringar trötta senare än yngre barn?', 'Melatoninet kommer senare på kvällen i puberteten', 'De är latare', 'De äter mer socker', 'De har mer läxor', 'I puberteten förskjuts dygnsrytmen ofta mot senare kvällar. Det är biologi.'],
  ['Hur lång är en sömncykel ungefär?', 'Cirka 90 minuter', 'Cirka 10 minuter', 'Cirka 4 timmar', 'Hela natten är en cykel', 'En natt består av flera cykler på ungefär 1,5 timme: lätt sömn, djupsömn och REM-sömn.'],
  ['När under natten finns mest djupsömn?', 'I början av natten', 'I slutet av natten', 'Precis innan man vaknar', 'Lika mycket hela natten', 'Djupsömnen dominerar de första cyklerna. Mot morgonen blir REM-sömnen längre.'],
  ['I vilken sömn drömmer man oftast tydligast?', 'REM-sömn', 'Djupsömn', 'Insomningen', 'När man är vaken', 'REM betyder snabba ögonrörelser. Hjärnan är aktiv och drömmarna är ofta livliga.'],
  ['Vad betyder att koffein har en halveringstid på 5 timmar?', 'Efter 5 timmar är hälften kvar', 'Efter 5 timmar är allt borta', 'Det verkar först efter 5 timmar', 'Man får dricka hälften så mycket', 'Halveringstid = tiden tills hälften är borta. Efter 10 timmar är en fjärdedel kvar.'],
  ['Du dricker 80 mg koffein kl 16. Halveringstid 5 h. Hur mycket är kvar kl 21?', '40 mg', '0 mg', '20 mg', '80 mg', '16 → 21 är 5 timmar = en halveringstid. 80 / 2 = 40 mg.'],
  ['Hur länge är halveringstiden för koffein hos vuxna, enligt Livsmedelsverket?', '3–7 timmar', '10–20 minuter', '1 dygn', '2 veckor', 'Den varierar mellan personer: 3–7 timmar hos vuxna. Därför är koffein sent på dagen en dålig idé.'],
  ['Hur mycket koffein per dag är Livsmedelsverkets råd för ungdomar under 16 år?', 'Högst 70 mg', 'Högst 400 mg', 'Högst 200 mg', 'Det finns inget råd', 'Ungefär en liten kopp kaffe. En stor burk energidryck kan ha omkring 200 mg.'],
  ['Finns det en lag om åldersgräns för energidryck i Sverige?', 'Nej, men en frivillig 15-årsgräns i många butiker', 'Ja, 18 år', 'Ja, 15 år i lag', 'Ja, 12 år', 'Dagligvaruhandeln har en frivillig överenskommelse: inte sälja till den som är under 15. Kiosker utanför den kan sälja ändå.'],
  ['Hur gör koffein dig piggare?', 'Det blockerar ämnet adenosin som gör dig trött', 'Det ger kroppen extra syre', 'Det ökar melatoninet', 'Det är fullt av kalorier', 'Adenosin byggs upp under dagen och gör dig sömnig. Koffein sätter sig i vägen för det.'],
  ['Vilket råd ger 1177 om mobilen och kvällen?', 'Undvik skärmar en timme före läggdags', 'Titta på mobilen tills du somnar', 'Ha mobilen under kudden', 'Höj ljusstyrkan på kvällen', '1177 råder att undvika mobil och surfplatta en timme före läggdags och låta skärmar ligga i ett annat rum.'],
  ['Vad kan starkt ljus från en skärm nära ögonen göra på kvällen?', 'Skjuta upp melatoninet', 'Göra dig tröttare snabbare', 'Öka djupsömnen', 'Ingenting alls', 'Ljus säger till hjärnan att det är dag. Då dröjer melatoninet.'],
  ['Vad hjälper dygnsrytmen att ställas tidigare?', 'Dagsljus på morgonen och samma tider varje dag', 'Sova till lunch på helgen', 'Energidryck på kvällen', 'Gaming sent', 'Ljus på morgonen och jämna tider. Stora skillnader mellan vardag och helg kan rubba rytmen.'],
  ['Du har pluggat glosor. Vad gör sömnen för det du lärt dig?', 'Hjälper hjärnan att spara det', 'Raderar det', 'Ingenting', 'Gör det svårare att minnas', 'Under sömnen bearbetar hjärnan det du lärt dig under dagen. Sömnbrist gör att det fastnar sämre.'],
  ['Vad händer ofta med humöret efter flera korta nätter?', 'Man blir lättare irriterad och stressad', 'Man blir alltid gladare', 'Ingenting', 'Man blir mindre hungrig', 'Sömnbrist gör det svårare att hantera känslor och stress.'],
  ['Hur påverkar för lite sömn en idrottare?', 'Sämre reaktion och återhämtning', 'Snabbare muskeltillväxt', 'Bättre kondition', 'Inte alls', 'Kroppen återhämtar sig mycket under sömnen. Reaktion och koordination blir sämre när du sovit för lite.'],
  ['Du sover 7 h i stället för 9 h fem nätter i rad. Hur stor sömnskuld?', '10 timmar', '2 timmar', '5 timmar', '35 timmar', '2 timmar för lite × 5 nätter = 10 timmar.'],
  ['Hur kan en energidryck påverka sömnen även om den druckits kl 16?', 'En del koffein finns kvar vid läggdags', 'Den gör dig tröttare', 'Koffein försvinner på en timme', 'Inte alls', 'Med 5 h halveringstid finns ungefär en fjärdedel kvar efter 10 timmar – vid 02 på natten.'],
  ['Vad står REM för?', 'Rapid eye movement – snabba ögonrörelser', 'Rest, eat, move', 'Rätt energi-mängd', 'Ett hormon', 'Under REM-sömn rör sig ögonen snabbt bakom ögonlocken.'],
  ['Varför kan det vara svårt att vakna när väckarklockan ringer mitt i djupsömnen?', 'Hjärnan är i sitt djupaste viloläge', 'Man har för mycket melatonin på morgonen alltid', 'Man drömmer för mycket', 'Det spelar ingen roll när den ringer', 'Väcks du ur djupsömn känner du dig ofta tung och groggy en stund.'],
  ['Vilken träning är bäst för sömnen enligt kvällsmodellen?', 'Träning tidigare på kvällen', 'Hård träning precis före läggdags', 'Ingen träning alls', 'Träning mitt i natten', 'Rörelse under dagen gör det lättare att somna. Hårt pass precis före läggdags kan hålla kroppen på högvarv en stund.'],
  ['Hur mycket koffein finns det ungefär i en liten kopp kaffe (1,5 dl)?', 'Ca 70 mg', 'Ca 5 mg', 'Ca 500 mg', 'Inget', 'Livsmedelsverket räknar med cirka 67 mg i 1,5 dl bryggkaffe.'],
  ['En kompis säger: ”Jag sover ikapp på helgen.” Vad stämmer bäst?', 'Det hjälper lite, men stora skillnader rubbar rytmen', 'Det tar bort all sömnskuld', 'Det är farligt att sova på helgen', 'Det gör att man somnar tidigare på söndag', 'Sovmorgon ger lite tillbaka, men sover du till lunch blir det svårare att somna söndag kväll.'],
];

// ---------- the stations ----------
const G = game({ id: 'somnlabbet', stations: [
  { id: 'kvall', max: 6, start: startKvall },
  { id: 'cykel', max: 6, start: startCykel },
  { id: 'koffein', max: 6, start: startKoffein },
  { id: 'brist', max: 6, start: startBrist },
  { id: 'plan', max: 4, start: startPlan },
  { id: 'quiz', bank: BANK, n: 8 },
] });
const { finish } = G;
const sound = (ok) => (ok ? G.right() : G.wrong());
const endText = (msg, now) => `${msg}<p class="cannow"><b>Det här kan du nu:</b> ${now}</p>`;

// ===== Station 1: predict, then see =====
const BASE = () => ({ slots: { 16: 'laxor', 18: 'middag' }, bed: 1350, wake: 1845, phone: false, half: 5 });
const K_TASKS = [
  () => { const s = pick([20, 21]); const e = pick([15, 16]); const pre = BASE(); pre.slots[s] = 'energi';
    return { pre, change: (ev) => { delete ev.slots[s]; ev.slots[e] = 'energi'; }, h: e, text: `Flytta energidrycken från kl ${s} till kl ${e}.`,
      why: `Koffeinet halveras ungefär var femte timme. Druckit kl ${e} har det hunnit brytas ner mycket mer vid läggdags än druckit kl ${s}.`, miss: 'Det spelar roll <i>när</i> du dricker – inte bara att du dricker. Mindre koffein kvar = lättare att somna.' }; },
  () => { const s = pick([17, 18]); const pre = BASE(); delete pre.slots[18]; pre.slots[s] = 'energi'; pre.slots[19] = 'middag';
    return { pre, change: (ev) => { ev.slots[s] = 'stor'; }, h: s, text: `Byt den lilla energidrycken (80 mg) kl ${s} mot en stor burk (ca 200 mg).`,
      why: 'Dubbelt så mycket koffein från start betyder dubbelt så mycket kvar vid läggdags – halveringen tar lika lång tid.', miss: 'Halveringen går lika fort, men 200 mg halverat är fortfarande mycket mer än 80 mg halverat.' }; },
  () => { const pre = BASE(); pre.phone = true; pre.slots[20] = 'gaming';
    return { pre, change: (ev) => { ev.phone = false; }, h: null, text: 'Lägg mobilen i ett annat rum i stället för i sängen.',
      why: 'Utan mobilen i sängen blir det inget ”ett klipp till”, och inget skarpt ljus nära ögonen som skjuter upp melatoninet.', miss: 'Mobilen i sängen tar tid (fler klipp) och håller hjärnan vaken. 1177 råder att ha skärmar i ett annat rum på natten.' }; },
  () => { const pre = BASE(); pre.slots[21] = 'gaming'; const e = pick([17, 19]);
    return { pre, change: (ev) => { delete ev.slots[21]; ev.slots[e] = 'gaming'; }, h: e, text: `Flytta gamingen från kl 21–22 till kl ${e}–${e + 1}.`,
      why: 'Sista timmen före läggdags behöver hjärnan varva ner. Spänning och skarpt ljus precis före sängen gör det svårare att somna.', miss: 'Det är samma mängd gaming – men tiden spelar roll. Sista timmen räknas extra.' }; },
  () => { const s = pick([16, 17]); const pre = BASE(); delete pre.slots[16]; pre.slots[19] = 'laxor'; pre.slots[s] = 'traning';
    return { pre, change: (ev) => { delete ev.slots[s]; ev.slots[21] = 'traning'; }, h: 21, text: `Flytta träningen från kl ${s} till kl 21–22, precis före läggdags.`,
      why: 'Ett hårt pass precis före sängen höjer puls och kroppstemperatur en stund. Tidigare på dagen gör träning det i stället lättare att somna.', miss: 'Träning är bra för sömnen – men ett hårt pass sista timmen kan hålla kroppen på högvarv.' }; },
  () => { const pre = BASE(); const e = pick([17, 19]);
    return { pre, change: (ev) => { delete ev.slots[18]; ev.slots[e] = 'middag'; }, h: e, text: `Ät middag kl ${e} i stället för kl 18.`,
      why: 'I modellen påverkar middagen inte insomningen – den är varken koffein, skärm eller hård träning.', miss: 'Allt påverkar inte sömnen. Leta efter koffein, skärm, hård träning och stress sista timmen.' }; },
  () => { const pre = BASE(); delete pre.slots[16]; pre.slots[21] = 'laxor';
    return { pre, change: (ev) => { delete ev.slots[21]; ev.slots[16] = 'laxor'; }, h: 16, text: 'Gör läxorna kl 16 i stället för kl 21.',
      why: 'Plugg sista timmen gör att tankarna snurrar när du lagt dig. Tidigt gjort = lugnare kväll.', miss: 'Sena läxor tar inte bara tid – hjärnan fortsätter jobba med dem när du ska sova.' }; },
  () => { const pre = BASE(); pre.slots[19] = 'energi';
    return { pre, change: (ev) => { ev.half = 7; }, h: null, text: 'Tänk dig en person som bryter ner koffein långsamt: halveringstid 7 h i stället för 5 h.',
      why: 'Hos vuxna är halveringstiden 3–7 h. Med längre halveringstid finns mer koffein kvar vid läggdags, fast drycken är densamma.', miss: 'Människor är olika. Samma burk kan störa en person mycket mer än en annan.' }; },
  () => { const pre = BASE(); pre.slots[20] = 'energi';
    return { pre, change: (ev) => { delete ev.slots[20]; }, h: 20, text: 'Drick vatten i stället för energidrycken kl 20.',
      why: 'Inget koffein = inget som blockerar tröttheten. Koffein sätter sig i vägen för adenosin, ämnet som gör dig sömnig.', miss: 'Koffein kl 20 finns till stor del kvar 22:30 – bara en halvering har inte ens hunnit ske.' }; },
  () => { const pre = BASE(); pre.slots[22] = 'serie'; pre.bed = 1380; const e = pick([19, 20]);
    return { pre, change: (ev) => { delete ev.slots[22]; ev.slots[e] = 'serie'; }, h: e, text: `Titta på serien kl ${e} i stället för kl 22, precis före läggdags.`,
      why: 'Skärm sista timmen räknas extra i modellen: ljus och spänning skjuter upp sömnen.', miss: 'Samma avsnitt – men tidpunkten avgör. 1177 råder: undvik skärm en timme före läggdags.' }; },
  () => { const pre = BASE(); pre.slots[17] = 'traning'; pre.slots[19] = 'energi'; const p = { ...pre, slots: { ...pre.slots } };
    return { pre: p, change: (ev) => { ev.bed = 1320; }, h: null, text: 'Lägg dig kl 22:00 i stället för 22:30 (energidryck kl 19).', ask: 'sleep',
      why: 'Du släcker tidigare, men lite mer koffein finns kvar. Totalt somnar du ändå tidigare och sover längre.', miss: 'Tidigare läggdags ger nästan alltid mer sömn – även om insomningen tar några minuter längre.' }; },
];

function startKvall() {
  const ev = BASE(); ev.slots[20] = 'gaming'; ev.slots[21] = 'energi';
  const pal = ['laxor', 'traning', 'gaming', 'serie', 'middag', 'energi', 'stor'];
  const dots = dotsUI($('k-dots'), 6); const res = [];
  $('k-end').innerHTML = ''; $('k-count').textContent = ''; dots.set(res);
  // explore first (PhET): play with the model, then start the questions
  timeline($('k-tl'), $('k-side'), ev, { palette: pal, editable: true });
  $('k-task').innerHTML = `<p><b>Prova fritt först.</b> Lägg in saker på kvällen, flytta läggdags och slå av och på mobilen i sängen. Se vad som händer med när du somnar.</p>
    <button class="primary" type="button" id="k-go">Jag är redo – starta 6 frågor</button>`;
  $('k-go').onclick = () => run();
  function run() {
    const queue = shuffle(K_TASKS).slice(0, 6).map((f) => ({ f, retry: false })); let i = 0; let got = 0;
    const next = () => {
      if (!queue.length) {
        $('k-count').textContent = ''; $('k-task').innerHTML = '';
        finish('kvall', got, 6, $('k-end'), endText(`rätt gissningar på första försöket.`, 'förklara hur koffein, skärm, träning och stress sista timmen påverkar insomningen – och planera en kväll utifrån det (BI.7-9.2.3, IDH.7-9.3.1).'));
        return;
      }
      const q = queue.shift(); const t = q.f();
      $('k-count').textContent = q.retry ? 'igen' : `${++i}/6`;
      const ev2 = { ...t.pre, slots: { ...t.pre.slots } };
      const before = model(ev2);
      const tl = timeline($('k-tl'), $('k-side'), ev2, { palette: [], editable: false });
      const ask = t.ask === 'sleep' ? 'Hur blir sömnens längd?' : 'Vad händer med när du somnar?';
      const opts = t.ask === 'sleep' ? [['Längre', 1], ['Ungefär samma', 0], ['Kortare', -1]] : [['Tidigare', -1], ['Ungefär samma tid', 0], ['Senare', 1]];
      $('k-task').innerHTML = `<p class="question">${q.retry ? '<span class="tag">Tillbaka igen</span> ' : ''}${t.text}</p><p>${ask} <b>Gissa först.</b></p><div class="choices three" id="k-ch"></div><p class="feedback" id="k-fb" aria-live="assertive"></p><button class="primary" type="button" id="k-next" hidden>Nästa</button>`;
      for (const [label, v] of opts) {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
        b.onclick = () => {
          if ($('k-ch').dataset.done) return; $('k-ch').dataset.done = 1;
          t.change(ev2); tl.flash(t.h);
          const a2 = model(ev2);
          const d = t.ask === 'sleep' ? a2.sleep - before.sleep : a2.asleep - before.asleep;
          const truth = t.ask === 'sleep' ? (d > 5 ? 1 : d < -5 ? -1 : 0) : (d > 5 ? 1 : d < -5 ? -1 : 0);
          const ok = v === truth;
          b.classList.add(ok ? 'right' : 'wrong'); b.textContent = (ok ? '✔ ' : '✘ ') + label;
          if (!ok) { $('k-ch').querySelectorAll('button').forEach((x, j) => { if (opts[j][1] === truth) { x.classList.add('right'); x.textContent = '✔ ' + opts[j][0]; } }); G.sk('hint'); }
          const change = t.ask === 'sleep' ? `Sömn: ${dur(before.sleep)} → <b>${dur(a2.sleep)}</b>` : `Somnar: ${clock(before.asleep)} → <b>${clock(a2.asleep)}</b> (${d > 0 ? '+' : d < 0 ? '−' : '±'}${Math.abs(Math.round(d))} min)`;
          $('k-fb').className = 'feedback ' + (ok ? 'ok' : 'no');
          $('k-fb').innerHTML = ok ? `✔ Rätt! ${change}. ${t.why}` : `✘ Inte riktigt. ${change}.<br><b>Så här är det:</b> ${t.miss} ${t.why}`;
          sound(ok);
          if (!q.retry) { res.push(ok); if (ok) got++; dots.set(res); if (!ok) queue.splice(Math.min(2, queue.length), 0, { f: q.f, retry: true }); }
          $('k-next').hidden = false; $('k-next').focus({ preventScroll: true });
        };
        $('k-ch').append(b);
      }
      $('k-next').onclick = next;
    };
    next();
  }
}

// ===== Station 2: the sleep cycle =====
function stageAt(m) { // m = minutes since falling asleep -> 3 deep, 2 light, 1 REM
  const c = Math.floor(m / 90); const p = m % 90;
  const deep = [40, 30, 15, 5, 0, 0, 0][Math.min(c, 6)]; const rem = [10, 15, 22, 28, 30, 30, 30][Math.min(c, 6)];
  if (p < 10) return 2; if (p < 10 + deep) return 3; if (p >= 90 - rem) return 1; return 2;
}
const STAGE = { 1: 'REM-sömn', 2: 'lätt sömn', 3: 'djupsömn', 0: 'vaken' };
function drawCycle(svg, s, w) {
  svg.innerHTML = '';
  const f = fsz(svg, 13); const X0 = Math.max(60, Math.round(f * 3.1)), X1 = 625, T0 = 1290, T1 = 1980; const x = (t) => X0 + (t - T0) / (T1 - T0) * (X1 - X0);
  const Y = { 0: 25, 1: 70, 2: 115, 3: 175 };
  const ink = css('--ink'); const grid = css('--grid');
  for (const [k, lab] of [[0, 'Vaken'], [1, 'REM'], [2, 'Lätt'], [3, 'Djup']]) {
    svg.append(svgEl('line', { x1: X0, x2: X1, y1: Y[k], y2: Y[k], stroke: grid, 'stroke-width': 1 }));
    svg.append(svgEl('text', { x: 4, y: Y[k] + f / 3, fill: ink, 'font-size': f }, lab));
  }
  for (let t = 1320; t <= 1950; t += f > 18 ? 240 : 120) { svg.append(svgEl('text', { x: x(t), y: 200 + f, fill: ink, 'font-size': f, 'text-anchor': 'middle' }, clock(t))); svg.append(svgEl('line', { x1: x(t), x2: x(t), y1: 190, y2: 197, stroke: ink })); }
  // stage path
  let d = `M${x(T0)},${Y[0]} L${x(s)},${Y[0]}`; let prev = 0;
  for (let t = s; t < w; t += 5) { const st = stageAt(t - s); if (st !== prev) { d += ` L${x(t)},${Y[prev]} L${x(t)},${Y[st]}`; prev = st; } }
  d += ` L${x(w)},${Y[prev]} L${x(w)},${Y[0]} L${x(T1)},${Y[0]}`;
  // deep / REM fills
  for (let t = s; t < w; t += 5) { const st = stageAt(t - s); if (st === 3) svg.append(svgEl('rect', { x: x(t), y: Y[2], width: x(t + 5) - x(t) + 0.5, height: Y[3] - Y[2], fill: css('--deep'), opacity: 0.55 })); if (st === 1) svg.append(svgEl('rect', { x: x(t), y: Y[1], width: x(t + 5) - x(t) + 0.5, height: Y[2] - Y[1], fill: css('--rem'), opacity: 0.5 })); }
  svg.append(svgEl('path', { d, fill: 'none', stroke: css('--brand'), 'stroke-width': 3, 'stroke-linejoin': 'round' }));
  for (let c = 1; s + c * 90 < w; c++) svg.append(svgEl('line', { x1: x(s + c * 90), x2: x(s + c * 90), y1: 15, y2: 190, stroke: grid, 'stroke-dasharray': '4 4' }));
  svg.append(svgEl('line', { x1: x(w), x2: x(w), y1: 18, y2: 190, stroke: css('--accent'), 'stroke-width': 2 }));
}
const C_FACTS = [
  ['Vad händer med melatoninet i puberteten?', 'Det börjar ofta komma senare på kvällen', 'Det slutar helt', 'Det kommer mitt på dagen', 'Djupsömnen ökar', 'Därför blir många tonåringar trötta senare – men skolan börjar lika tidigt.'],
  ['Vad gör starkt ljus nära ögonen sent på kvällen?', 'Kan skjuta upp melatoninet', 'Ökar melatoninet', 'Gör REM-sömnen längre', 'Ingenting', 'Ljus är kroppens signal för dag. Dämpat ljus på kvällen hjälper melatoninet.'],
  ['Vilket stadium drömmer man oftast tydligast i?', 'REM-sömn', 'Djupsömn', 'Lätt sömn', 'Vaken', 'I REM-sömn är hjärnan aktiv, ögonen rör sig snabbt och drömmarna är livliga.'],
  ['Vad hjälper dygnsrytmen att flytta sig tidigare?', 'Dagsljus på morgonen', 'Sovmorgon till kl 12', 'Skärm i sängen', 'Energidryck på kvällen', 'Morgonljus ”ställer klockan” i hjärnan. Jämna tider varje dag hjälper också.'],
  ['En tonåring blir sällan trött före kl 23. Vad är troligast?', 'Dygnsrytmen har förskjutits – vanligt i puberteten', 'Hen är lat', 'Hen behöver mindre sömn än barn', 'Det är omöjligt att påverka', '1177: under puberteten sker ofta en förskjutning mot att vara uppe längre på kvällen. Ljus och tider kan påverka.'],
  ['Hur ser en sömncykel ut, i ordning?', 'Lätt sömn → djupsömn → lätt → REM', 'REM → vaken → djup', 'Bara djupsömn', 'Djup → vaken → djup', 'Varje cykel på ungefär 90 min går ner i djup sömn och upp igen, ofta till REM i slutet.'],
];
function startCykel() {
  const sIn = $('c-s'), wIn = $('c-w'), svg = $('c-chart');
  const dots = dotsUI($('c-dots'), 6); const res = [];
  $('c-end').innerHTML = '';
  const paint = () => {
    const s = +sIn.value, w = +wIn.value; drawCycle(svg, s, w);
    $('c-s-out').textContent = clock(s); $('c-w-out').textContent = clock(w);
    sIn.setAttribute('aria-valuetext', clock(s)); wIn.setAttribute('aria-valuetext', clock(w));
    const st = stageAt(w - s); const cyc = (w - s) / 90;
    $('c-read').innerHTML = `Du sover <b>${dur(w - s)}</b> ≈ <b>${String(Math.round(cyc * 10) / 10).replace('.', ',')}</b> cykler. Väckarklockan ringer i <b>${STAGE[st]}</b>${st === 3 ? ' – du vaknar tung och groggy.' : st === 1 ? ' – du minns kanske en dröm.' : ' – lättast att vakna.'} <span class="fine">Schematisk bild – varje natt ser olika ut. Lila = REM-sömn, mörkblått = djupsömn, streckat = ny cykel.</span>`;
  };
  sIn.oninput = paint; wIn.oninput = paint; sIn.value = 1380; wIn.value = 1845; paint();
  let melWho = 'ton'; const onResize = () => { paint(); mel(melWho); }; addEventListener('resize', onResize); G.cleanups.push(() => removeEventListener('resize', onResize));
  // melatonin panel
  const mel = (who) => {
    melWho = who; const m = $('c-mel-chart'); m.innerHTML = ''; const f = fsz(m, 13); const X0 = 20, X1 = 625; const T0 = 1080, T1 = 1980; const x = (t) => X0 + (t - T0) / (T1 - T0) * (X1 - X0);
    const on = who === 'ton' ? 1350 : 1230; const ink = css('--ink');
    let d = ''; for (let t = T0; t <= T1; t += 10) { const r = t < on ? 0 : t < on + 150 ? (t - on) / 150 : t < 1830 ? 1 : Math.max(0, 1 - (t - 1830) / 120); d += `${d ? 'L' : 'M'}${x(t)},${130 - r * 95} `; }
    m.append(svgEl('path', { d: d + `L${x(T1)},130 L${x(T0)},130 Z`, fill: css('--rem'), opacity: 0.35 }));
    m.append(svgEl('path', { d, fill: 'none', stroke: css('--brand'), 'stroke-width': 3 }));
    for (let t = 1080 + (f > 18 ? 180 : 0); t <= 1940; t += f > 18 ? 360 : 180) m.append(svgEl('text', { x: x(t), y: 140 + f, fill: ink, 'font-size': f, 'text-anchor': 'middle' }, clock(t)));
    m.append(svgEl('text', { x: x(on) + (who === 'ton' ? -6 : 6), y: 14 + f / 2, fill: ink, 'font-size': f, 'text-anchor': who === 'ton' ? 'end' : 'start' }, 'sömnig →'));
    m.append(svgEl('line', { x1: x(on), x2: x(on), y1: 20, y2: 130, stroke: css('--accent'), 'stroke-dasharray': '5 4', 'stroke-width': 2 }));
    document.querySelectorAll('[data-mel]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mel === who)));
    $('c-mel-text').innerHTML = who === 'ton'
      ? 'I puberteten börjar kroppen ofta utsöndra <b>melatonin</b> – sömnhormonet – senare på kvällen. Därför blir många tonåringar trötta senare. Det är biologi, inte lathet. Men skolan börjar lika tidigt, så sömnen blir kortare. Starkt ljus på kvällen kan skjuta upp melatoninet ännu mer; dagsljus på morgonen hjälper rytmen tillbaka.'
      : 'Hos yngre barn kommer melatoninet ofta tidigare på kvällen – därför somnar de tidigare. Jämför med tonåringen.';
    $('c-mel-text').innerHTML += ' <span class="fine">(Schematisk kurva – tiderna varierar mellan personer.)</span>';
  };
  document.querySelectorAll('[data-mel]').forEach((b) => { b.onclick = () => mel(b.dataset.mel); }); mel('ton');

  const regions = $('c-regions');
  const gens = [
    () => ({ type: 'region', text: 'Tryck på den del av natten där det finns <b>mest djupsömn</b>.', ans: 0, why: 'Djupsömnen är längst i de första cyklerna – kroppen tar igen sig först. Därför är början av natten extra värdefull.' }),
    () => ({ type: 'region', text: 'Tryck på den del av natten där <b>REM-sömnen</b> är längst.', ans: 2, why: 'REM-perioderna blir längre för varje cykel. Sover du för kort missar du mycket REM – den sömn där hjärnan bearbetar dagen.' }),
    () => { const s = pick([1335, 1350, 1365, 1380, 1395]); const c = pick([4, 5, 6]); const w = s + c * 90 + pick([0, 15, 30]);
      return { type: 'mc', text: `Du somnar ${clock(s)} och väckarklockan ringer ${clock(w)}. Hur många <b>hela</b> cykler à 90 min hinner du?`, set: [s, w], answers: [String(c), String(c + 1), String(c - 1), String(c + 2)], why: `${dur(w - s)} = ${w - s} min. ${w - s} / 90 = ${String(Math.round((w - s) / 90 * 10) / 10).replace('.', ',')} → ${c} hela cykler.` }; },
    () => { const s = pick([1350, 1380, 1410]); const c = pick([5, 6]);
      return { type: 'slider', text: `Du somnar ${clock(s)}. Ställ väckarklockan så att du vaknar efter exakt <b>${c} hela cykler</b> (±10 min).`, s, target: s + c * 90, why: `${c} × 90 min = ${dur(c * 90)}. ${clock(s)} + ${dur(c * 90)} = ${clock(s + c * 90)}. Då har du just avslutat en cykel och är i lätt sömn – lättare att vakna.` }; },
    () => { const s = pick([1350, 1365, 1380, 1395]);
      return { type: 'slider', text: `Du somnar ${clock(s)}. Ställ väckarklockan så att du får <b>minst 9 timmar</b> men vaknar senast 08:30.`, s, check: (w) => w - s >= 540 && w <= 1950, why: `${clock(s)} + 9 h = ${clock(s + 540)}. Allt mellan ${clock(s + 540)} och 08:30 fungerar.` }; },
    ...C_FACTS.map((f) => () => ({ type: 'mc', text: f[0], answers: f.slice(1, 5), why: f[5] })),
  ];
  const queue = shuffle(gens).slice(0, 6).map((f) => ({ f, retry: false })); let i = 0; let got = 0;
  dots.set(res);
  const next = () => {
    regions.hidden = true; regions.innerHTML = '';
    if (!queue.length) { $('c-count').textContent = ''; $('c-task').innerHTML = '';
      finish('cykel', got, 6, $('c-end'), endText('rätt på första försöket.', 'beskriva sömnens cykler, var djupsömn och REM finns, och varför melatoninet gör att tonåringar ofta blir trötta senare (BI.7-9.2.1, BI.7-9.2.3).')); return; }
    const q = queue.shift(); const t = q.f(); $('c-count').textContent = q.retry ? 'igen' : `${++i}/6`;
    $('c-task').innerHTML = `<p class="question">${q.retry ? '<span class="tag">Tillbaka igen</span> ' : ''}${t.text}</p><div class="choices" id="c-ch"></div><p class="feedback" id="c-fb" aria-live="assertive"></p><button class="primary" type="button" id="c-next" hidden>Nästa</button>`;
    let first = true;
    const done = (ok) => {
      if (!ok) { first = false; G.sk('hint'); }
      if (ok) { if (!q.retry) { res.push(first); if (first) got++; else queue.splice(Math.min(2, queue.length), 0, { f: q.f, retry: true }); dots.set(res); }
        $('c-fb').className = 'feedback ok'; $('c-fb').innerHTML = `✔ Rätt! ${t.why}`; sound(true); $('c-next').hidden = false; }
    };
    let tries = 0;
    const wrongFb = (extra) => { tries++; $('c-fb').className = 'feedback no'; $('c-fb').innerHTML = tries === 1 && t.type !== 'mc' ? `✘ Inte riktigt. ${extra || ''} ${t.type === 'region' ? 'Titta på var de mörka (djup) och lila (REM) fälten är störst.' : 'Räkna med 90 minuter per cykel.'} Prova igen.` : `✘ Inte riktigt. ${extra || ''} <b>Så här tänker du:</b> ${t.why}`; sound(false); };
    if (t.set) { sIn.value = t.set[0]; wIn.value = t.set[1]; paint(); }
    if (t.type === 'mc') {
      G.choices($('c-ch'), t.answers, () => done(true), () => { first = false; wrongFb(); });
    } else if (t.type === 'region') {
      const s0 = 1380, w0 = 1860; sIn.value = s0; wIn.value = w0; paint();
      regions.hidden = false;
      const px = (t2) => (60 + (t2 - 1290) / 690 * 565) / 640 * 100;
      ['Början av natten', 'Mitten av natten', 'Slutet av natten'].forEach((lab, k) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'region'; b.setAttribute('aria-label', lab); b.innerHTML = `<span>${lab}</span>`; b.style.left = px(s0 + k * 160) + '%'; b.style.width = (px(s0 + (k + 1) * 160) - px(s0 + k * 160)) + '%';
        b.onclick = () => { if (!$('c-next').hidden) return; if (k === t.ans) { b.classList.add('right'); b.querySelector('span').textContent = '✔ ' + lab; done(true); } else { b.classList.add('wrong'); b.querySelector('span').textContent = '✘ ' + lab; first = false; G.sk('hint'); wrongFb(); } };
        regions.append(b);
      });
    } else {
      sIn.value = t.s; paint();
      const b = document.createElement('button'); b.type = 'button'; b.className = 'primary'; b.textContent = 'Kontrollera väckarklockan';
      b.onclick = () => { if (!$('c-next').hidden) return; const w = +wIn.value; const ok = t.check ? t.check(w) : Math.abs(w - t.target) <= 10; if (ok) done(true); else { first = false; G.sk('hint'); wrongFb(`Du ställde ${clock(w)}.`); } };
      $('c-ch').append(b);
      $('c-fb').innerHTML = '<span class="fine">Använd reglaget <b>Väckarklockan</b> ovanför (pilknapparna fungerar också).</span>';
    }
    $('c-next').onclick = next;
  };
  next();
}

// ===== Station 3: caffeine =====
const DRINKS = [['kaffe', 'Kaffe 1,5 dl', 67], ['energi', 'Energidryck 25 cl', 80], ['stor', 'Energidryck 35,5 cl', 200]];
function startKoffein() {
  let dose = 80; const svg = $('f-chart'); const tIn = $('f-t'), hIn = $('f-h'), bIn = $('f-b');
  const dots = dotsUI($('f-dots'), 6); const res = [];
  $('f-end').innerHTML = '';
  const dr = $('f-drinks'); dr.innerHTML = '';
  for (const [, lab, mg] of DRINKS) { const b = document.createElement('button'); b.type = 'button'; b.className = 'pill'; b.dataset.mg = mg; b.innerHTML = `${lab} <small>≈ ${mg} mg</small>`; b.onclick = () => { dose = mg; paint(); }; dr.append(b); }
  const left = (t, h, b) => dose * 0.5 ** ((b - t) / 60 / h);
  function paint() {
    const t = +tIn.value, h = +hIn.value, b = +bIn.value;
    dr.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(+x.dataset.mg === dose)));
    $('f-t-out').textContent = clock(t); $('f-h-out').textContent = `${String(h).replace('.', ',')} h`; $('f-b-out').textContent = clock(b);
    tIn.setAttribute('aria-valuetext', clock(t)); hIn.setAttribute('aria-valuetext', `${h} timmar`); bIn.setAttribute('aria-valuetext', clock(b));
    svg.innerHTML = ''; const f = fsz(svg, 13); const X0 = Math.max(52, f * 2.4), X1 = 628, T0 = 600, T1 = 1560; const x = (v) => X0 + (v - T0) / (T1 - T0) * (X1 - X0); const y = (mg) => 205 - mg / 220 * 185;
    const ink = css('--ink'); const grid = css('--grid');
    for (const mg of [0, 50, 100, 150, 200]) { svg.append(svgEl('line', { x1: X0, x2: X1, y1: y(mg), y2: y(mg), stroke: grid })); svg.append(svgEl('text', { x: X0 - 6, y: y(mg) + f / 3, 'font-size': f, fill: ink, 'text-anchor': 'end' }, mg)); }
    for (let v = 600 + (f > 18 ? 120 : 0); v <= 1530; v += f > 18 ? 240 : 120) svg.append(svgEl('text', { x: x(v), y: 212 + f, 'font-size': f, fill: ink, 'text-anchor': 'middle' }, clock(v)));
    // half-life steps
    for (let k = 1; t + k * h * 60 <= T1; k++) { const v = t + k * h * 60; svg.append(svgEl('line', { x1: x(v), x2: x(v), y1: y(dose / 2 ** k), y2: y(0), stroke: grid, 'stroke-dasharray': '3 4' })); svg.append(svgEl('text', { x: x(v) + 3, y: y(dose / 2 ** k) - 6, 'font-size': f, fill: ink, opacity: 0.8 }, k === 1 ? '½' : k === 2 ? '¼' : k === 3 ? '⅛' : '')); }
    let d = `M${x(T0)},${y(0)} L${x(t)},${y(0)} L${x(t)},${y(dose)}`; for (let v = t; v <= T1; v += 10) d += ` L${x(v)},${y(dose * 0.5 ** ((v - t) / 60 / h))}`;
    svg.append(svgEl('path', { d: d + ` L${x(T1)},${y(0)} Z`, fill: css('--accent'), opacity: 0.18 }));
    svg.append(svgEl('path', { d, fill: 'none', stroke: css('--accent'), 'stroke-width': 3 }));
    const l = left(t, h, b);
    svg.append(svgEl('line', { x1: x(b), x2: x(b), y1: 8, y2: y(0), stroke: css('--brand'), 'stroke-width': 2 }));
    svg.append(svgEl('text', { x: x(b) + (x(b) > 420 ? -6 : 6), y: 6 + f, 'font-size': f, fill: css('--brand'), 'font-weight': 700, 'text-anchor': x(b) > 520 ? 'end' : 'start' }, `${Math.round(l)} mg kvar`));
    svg.append(svgEl('circle', { cx: x(b), cy: y(l), r: 6, fill: css('--brand') }));
    $('f-read').innerHTML = `<span class="fine">Kurvan visar mg koffein i kroppen.</span> Vid läggdags ${clock(b)} finns ca <b>${Math.round(l)} mg</b> av ${dose} mg kvar (${Math.round(100 * l / dose)} %). <span class="fine">Förenklat: vi räknar som att allt tas upp direkt (egentligen 0,5–2 h). Hos vuxna är halveringstiden 3–7 h, ofta räknar man med ca 5 h. Livsmedelsverkets råd: under 16 år högst 70 mg koffein per dag. Många butiker säljer inte energidryck till den som är under 15 år (frivillig överenskommelse, ingen lag).</span>`;
  }
  addEventListener('resize', paint); G.cleanups.push(() => removeEventListener('resize', paint));
  tIn.oninput = hIn.oninput = bIn.oninput = paint; tIn.value = 960; hIn.value = 5; bIn.value = 1350; paint();

  const halves = (k) => Array.from({ length: k }, (_, j) => j);
  const gens = [
    () => { const D = pick([80, 200, 160]); const [T, k] = pick([[4, 1], [5, 1], [6, 1], [4, 2], [5, 2], [6, 2], [3, 3], [4, 3]]); const t0 = pick([1320, 1350, 1380]) - k * T * 60; const ans = D / 2 ** k;
      return { type: 'num', text: `Du dricker <b>${D} mg</b> koffein kl ${clock(t0)}. Halveringstid <b>${T} h</b>. Hur många mg finns kvar kl ${clock(t0 + k * T * 60)}?`, ans, unit: 'mg', show: [D, t0, T, t0 + k * T * 60],
        why: `${k * T} timmar = ${k} halveringstid${k > 1 ? 'er' : ''}: ${[D, ...halves(k).map((j) => D / 2 ** (j + 1))].map((v) => fmt(v, v % 1 ? 1 : 0)).join(' → ')} mg.`, miss: 'Vanligt fel: att dra av lika mycket varje gång. Halvera i stället – varje halveringstid tar bort hälften av det som är <i>kvar</i>.' }; },
    () => { const D = pick([200, 160, 80]); const T = pick([4, 5, 6]); const k = pick([2, 3]); const ans = k * T;
      return { type: 'num', text: `Hur många timmar tar det tills <b>${D} mg</b> har blivit <b>${fmt(D / 2 ** k, D / 2 ** k % 1 ? 1 : 0)} mg</b>, om halveringstiden är ${T} h?`, ans, unit: 'h',
        why: `${D} → ${halves(k).map((j) => fmt(D / 2 ** (j + 1), D / 2 ** (j + 1) % 1 ? 1 : 0)).join(' → ')}: ${k} halveringar × ${T} h = ${ans} h.`, miss: 'Räkna hur många gånger du halverar, och gånger det med halveringstiden.' }; },
    () => { const t1 = pick([19, 20]) * 60; const t2 = pick([13, 14]) * 60; const b = 1350; const T = 5; const a = 80 * 0.5 ** ((b - t1) / 300); const c = 200 * 0.5 ** ((b - t2) / 300);
      const r = a > c ? `80 mg kl ${clock(t1)}` : `200 mg kl ${clock(t2)}`; const w = a > c ? `200 mg kl ${clock(t2)}` : `80 mg kl ${clock(t1)}`;
      return { type: 'mc', text: `Vilket ger mest koffein kvar vid läggdags 22:30 (halveringstid 5 h)?`, answers: [r, w, 'Lika mycket', 'Inget av dem – koffeinet är borta'],
        why: `80 mg kl ${clock(t1)} → ca ${Math.round(a)} mg kvar. 200 mg kl ${clock(t2)} → ca ${Math.round(c)} mg kvar. Både mängden och tiden avgör.`, show2: [[80, t1], [200, t2]] }; },
    () => ({ type: 'mc', text: 'Två kompisar dricker samma burk kl 17. Den ena sover sämre. Vad kan förklara det?', answers: ['Halveringstiden skiljer mellan personer', 'Koffein fungerar bara på vissa', 'Det är slumpen helt och hållet', 'Den ena drack snabbare'],
      why: 'Livsmedelsverket: det finns individuella skillnader i hur snabbt kroppen bryter ner koffein, och vikten spelar roll – lägre vikt ger ofta större känslighet.' }),
    () => ({ type: 'mc', text: 'Livsmedelsverkets råd: under 16 år högst 70 mg koffein per dag. Hur mycket är en stor burk energidryck (35,5 cl, ca 200 mg)?', answers: ['Nästan tre gånger rådet', 'Precis lagom', 'Hälften av rådet', 'Lite under rådet'],
      why: '200 / 70 ≈ 2,9. Rådet motsvarar ungefär en liten kopp kaffe.' }),
    () => { const T = 5; const t0 = pick([15, 16, 17]) * 60; const b = 1350; const l = Math.round(80 * 0.5 ** ((b - t0) / 60 / T));
      return { type: 'num', text: `Använd grafen: 80 mg kl ${clock(t0)}, halveringstid 5 h, läggdags 22:30. Hur många mg är kvar? (±3 mg)`, ans: l, unit: 'mg', tol: 3, show: [80, t0, T, b],
        why: `${dur(b - t0)} är ${String(Math.round((b - t0) / 60 / T * 10) / 10).replace('.', ',')} halveringstider → ca ${l} mg. Ställ in reglagen så ser du det i grafen.`, miss: 'Ställ in dryck, tid och läggdags i grafen och läs av punkten vid sängen.' }; },
    () => ({ type: 'mc', text: 'Hur gör koffein dig piggare?', answers: ['Det blockerar adenosin, ämnet som gör dig trött', 'Det ger energi som kalorier', 'Det ökar melatoninet', 'Det sänker pulsen'],
      why: 'Adenosin byggs upp när du är vaken och gör dig sömnig. Koffein sätter sig på samma ställen i hjärnan – tröttheten märks inte, men den försvinner inte.' }),
    () => ({ type: 'mc', text: 'Vad gäller för energidryck och ålder i svenska butiker?', answers: ['Frivillig 15-årsgräns i dagligvaruhandeln – ingen lag', 'Lag om 18-årsgräns', 'Lag om 15-årsgräns', 'Ingen säljer till under 18'],
      why: 'Livsmedelsverket: det finns ingen lagstadgad åldersgräns, men en frivillig överenskommelse inom Svensk Dagligvaruhandel om att inte sälja till barn under 15 år. Butiker utanför den kan sälja ändå.' }),
  ];
  const queue = shuffle(gens).slice(0, 6).map((f) => ({ f, retry: false })); let i = 0; let got = 0; dots.set(res);
  const next = () => {
    if (!queue.length) { $('f-count').textContent = ''; $('f-task').innerHTML = '';
      finish('koffein', got, 6, $('f-end'), endText('rätt på första försöket.', 'räkna med halveringstid och förklara varför koffein sent på dagen påverkar sömnen (BI.7-9.2.3).')); return; }
    const q = queue.shift(); const t = q.f(); $('f-count').textContent = q.retry ? 'igen' : `${++i}/6`;
    $('f-task').innerHTML = `<p class="question">${q.retry ? '<span class="tag">Tillbaka igen</span> ' : ''}${t.text}</p><div id="f-ans"></div><p class="feedback" id="f-fb" aria-live="assertive"></p><button class="primary" type="button" id="f-next" hidden>Nästa</button>`;
    let first = true;
    const ok = () => { if (!q.retry) { res.push(first); if (first) got++; else queue.splice(Math.min(2, queue.length), 0, { f: q.f, retry: true }); dots.set(res); }
      $('f-fb').className = 'feedback ok'; $('f-fb').innerHTML = `✔ Rätt! ${t.why}`; sound(true); $('f-next').hidden = false; };
    let tries = 0;
    const bad = (extra) => { first = false; tries++; G.sk('hint'); $('f-fb').className = 'feedback no';
      $('f-fb').innerHTML = tries === 1 && t.miss ? `✘ ${extra || 'Inte riktigt.'} ${t.miss} Prova igen.` : `✘ ${extra || 'Inte riktigt.'} <b>Så här räknar du:</b> ${t.why} Prova igen.`; sound(false); };
    if (t.type === 'num') {
      $('f-ans').innerHTML = `<div class="row"><label class="num">Svar <input id="f-in" type="text" inputmode="decimal" autocomplete="off" aria-label="Ditt svar i ${t.unit}"> ${t.unit}</label><button class="primary" type="button" id="f-check">Kontrollera</button>${t.show ? '<button class="secondary" type="button" id="f-show">Visa i grafen</button>' : ''}</div>`;
      const check = () => { if (!$('f-next').hidden) return; const v = parseFloat(($('f-in').value || '').replace(',', '.').replace(/[^\d.]/g, '')); if (Number.isNaN(v)) { $('f-fb').className = 'feedback no'; $('f-fb').textContent = 'Skriv ett tal.'; return; }
        const tol = t.tol ?? Math.max(1, t.ans * 0.06); if (Math.abs(v - t.ans) <= tol) ok(); else bad(`${fmt(v, v % 1 ? 1 : 0)} ${t.unit} stämmer inte.`); };
      $('f-check').onclick = check; $('f-in').addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); });
      if (t.show) $('f-show').onclick = () => { const [D, t0, T, b] = t.show; dose = D; tIn.value = t0; hIn.value = T; bIn.value = Math.min(1470, Math.max(1260, b)); paint(); G.sk('hint'); first = false; $('f-show').disabled = true; $('f-fb').className = 'feedback'; $('f-fb').textContent = 'Grafen visar nu uppgiften (räknas som ledtråd).'; };
    } else {
      G.choices($('f-ans'), t.answers, ok, () => bad());
      $('f-ans').className = 'choices';
    }
    $('f-next').onclick = next;
  };
  next();
}

// ===== Station 4: too little sleep =====
const BINS = [['minne', '🧠 Minne och skola'], ['humor', '🌧️ Humör och känslor'], ['kropp', '⚽ Träning och kropp']];
const CARDS = [
  ['minne', 'Glosorna du pluggade igår sitter sämre.', 'Under sömnen sparar hjärnan det du lärt dig. Kort sömn = sämre inlärning.'],
  ['minne', 'Du läser samma mening tre gånger utan att den fastnar.', 'Koncentrationen är bland det första som blir sämre när du sovit för lite.'],
  ['minne', 'Det är svårare att lösa en ny sorts uppgift på provet.', 'Problemlösning kräver en utvilad hjärna.'],
  ['minne', 'Du glömmer vad läraren sa i början av lektionen.', 'Trött hjärna = sämre korttidsminne och uppmärksamhet.'],
  ['minne', 'Det är svårt att hålla fokus på en lång genomgång.', 'Uppmärksamheten tröttnar snabbare efter för lite sömn.'],
  ['minne', 'Du gör fler slarvfel i matten.', 'Trötthet gör att du missar detaljer.'],
  ['humor', 'Du blir irriterad på småsaker.', 'Sömnbrist gör det svårare att hantera känslor.'],
  ['humor', 'Allt känns mer stressigt än vanligt.', 'Kort sömn och stress förstärker varandra.'],
  ['humor', 'Du orkar inte riktigt träffa kompisar.', 'Trötthet tar bort lust och ork.'],
  ['humor', 'Det är svårare att släppa en oro.', 'En utvilad hjärna hanterar oro bättre.'],
  ['humor', 'Du reagerar starkare när något går emot dig.', 'Känslorna tar över lättare när du sovit för lite.'],
  ['humor', 'Saker du brukar gilla känns inte lika roliga.', 'Sömnbrist under längre tid kan påverka hur du mår.'],
  ['kropp', 'Din reaktion i matchen är långsammare.', 'Reaktionstiden blir längre när du sovit för lite.'],
  ['kropp', 'Kroppen återhämtar sig sämre efter träningen.', 'Mycket av återhämtningen sker under sömnen, särskilt djupsömnen.'],
  ['kropp', 'Passningarna sitter inte – koordinationen är sämre.', 'Koordination och precision blir sämre vid trötthet.'],
  ['kropp', 'Risken att skada sig på träningen ökar.', 'Trött kropp och sämre reaktion = större risk för skador.'],
  ['kropp', 'Du orkar mindre på passet.', 'Uthållighet och ork går ner efter dåliga nätter.'],
  ['kropp', 'Du blir mer sugen på godis och snabba kolhydrater.', 'Sömnbrist påverkar aptiten – många blir sugna på sött.'],
];
function startBrist() {
  const hIn = $('b-h'); const dots = dotsUI($('b-dots'), 6); const res = [];
  $('b-end').innerHTML = '';
  const paint = () => {
    const h = +hIn.value; const debt = Math.max(0, 5 * (9 - h));
    $('b-h-out').textContent = `${String(h).replace('.', ',')} h`; hIn.setAttribute('aria-valuetext', `${h} timmar`);
    $('b-week').innerHTML = ['Mån', 'Tis', 'Ons', 'Tor', 'Fre'].map((d) => `<div><span class="bars"><i class="need"></i><i class="got ${h >= 8 ? 'okb' : ''}" style="height:${h / 10 * 100}%"></i></span><small>${d}</small></div>`).join('');
    $('b-read').innerHTML = debt > 0 ? `Vi räknar med ett behov på 9 h (mitt i 8–10 h). Sömnskuld efter en skolvecka: <b>${String(debt).replace('.', ',')} timmar</b> – som att missa ${String(Math.round(debt / 9 * 10) / 10).replace('.', ',')} hela nätter. Sovmorgon på helgen hjälper lite, men stora skillnader mellan vardag och helg kan rubba dygnsrytmen.` : 'Ingen sömnskuld i veckan – du sover minst 9 h. Snyggt!';
  };
  hIn.oninput = paint; hIn.value = 7; paint();
  const deck = shuffle(BINS.flatMap(([b]) => shuffle(CARDS.filter((c) => c[0] === b)).slice(0, 2))).map((c) => ({ c, retry: false }));
  let i = 0; let got = 0; dots.set(res);
  const next = () => {
    if (!deck.length) { $('b-count').textContent = ''; $('b-task').innerHTML = '';
      finish('brist', got, 6, $('b-end'), endText('rätt sorterade på första försöket.', 'beskriva hur för lite sömn påverkar minne, humör och träning – både psykisk och fysisk hälsa (BI.7-9.2.3, IDH.7-9.3.5).')); return; }
    const d = deck.shift(); const [bin, text, why] = d.c; $('b-count').textContent = d.retry ? 'igen' : `${++i}/6`;
    $('b-task').innerHTML = `<p>Vad påverkas? <b>Dra kortet</b> till rätt låda – eller tryck på lådan.</p><div class="sortcard" id="b-card" tabindex="-1">${d.retry ? '<span class="tag">Tillbaka igen</span> ' : ''}“${text}”</div><div class="bins" id="b-bins"></div><p class="feedback" id="b-fb" aria-live="assertive"></p><button class="primary" type="button" id="b-next" hidden>Nästa kort</button>`;
    let first = true; let over = false;
    const answer = (k, btn) => {
      if (over) return;
      if (k === bin) { over = true; btn.classList.add('right'); btn.querySelector('b').textContent = '✔ ' + BINS.find((x) => x[0] === k)[1];
        if (!d.retry) { res.push(first); if (first) got++; else deck.splice(Math.min(2, deck.length), 0, { c: d.c, retry: true }); dots.set(res); }
        $('b-card').classList.add('placed'); $('b-fb').className = 'feedback ok'; $('b-fb').innerHTML = `✔ Rätt! ${why}`; sound(true); $('b-next').hidden = false; $('b-next').focus({ preventScroll: true });
      } else { first = false; G.sk('hint'); btn.classList.add('wrong'); btn.querySelector('b').textContent = '✘ ' + BINS.find((x) => x[0] === k)[1];
        $('b-fb').className = 'feedback no'; $('b-fb').innerHTML = `✘ Nästan. Fråga dig: händer det i <i>tänkandet</i>, i <i>känslorna</i> eller i <i>kroppen</i>? Prova en annan låda.`; sound(false); }
    };
    for (const [k, lab] of BINS) { const b = document.createElement('button'); b.type = 'button'; b.className = 'bin'; b.dataset.k = k; b.innerHTML = `<b>${lab}</b>`; b.onclick = () => answer(k, b); $('b-bins').append(b); }
    // drag the card onto a bin
    const card = $('b-card');
    card.addEventListener('pointerdown', (e) => {
      if (over) return; const sx = e.clientX, sy = e.clientY; let moved = false; card.setPointerCapture(e.pointerId);
      const mv = (m) => { const dx = m.clientX - sx, dy = m.clientY - sy; if (!moved && Math.hypot(dx, dy) > 6) moved = true; if (moved) { card.style.transform = `translate(${dx}px,${dy}px) rotate(${dx / 30}deg)`; card.classList.add('dragging'); } };
      const up = (u) => { card.removeEventListener('pointermove', mv); card.removeEventListener('pointerup', up); card.removeEventListener('pointercancel', up); card.style.transform = ''; card.classList.remove('dragging');
        if (moved) { card.style.visibility = 'hidden'; const t = document.elementFromPoint(u.clientX, u.clientY)?.closest('.bin'); card.style.visibility = ''; if (t) answer(t.dataset.k, t); } };
      card.addEventListener('pointermove', mv); card.addEventListener('pointerup', up); card.addEventListener('pointercancel', up);
    });
    $('b-next').onclick = next;
  };
  next();
}

// ===== Station 5: plan a good evening, with a score =====
const SCEN = [
  { text: 'Tisdag. Läxor <b>2 h</b>. Kompisarna kör en match i spelet <b>21–22</b> (fast tid) – vill du vara med? Du vaknar 06:45.', req: { laxor: 2 }, locked: { 21: 'gaming' }, wake: 1845 },
  { text: 'Fotbollsträning <b>19–20</b> är fast. Läxor <b>1 h</b>. Du vaknar 06:30.', req: { laxor: 1 }, locked: { 19: 'traning' }, wake: 1830 },
  { text: 'Prov imorgon. Skolan slutar 16. Plugga <b>2 h</b> och <b>träna 1 h</b>. En kompis bjuder på en stor energidryck för att orka – du väljer själv. Du vaknar 06:45.', req: { laxor: 2, traning: 1 }, locked: { 15: 'skola' }, wake: 1845 },
  { text: 'Sovmorgon – du vaknar 08:15. <b>Gaming 2 h</b> och läxor <b>1 h</b>.', req: { gaming: 2, laxor: 1 }, locked: {}, wake: 1935 },
  { text: 'Handbollsmatch <b>20–21</b> (fast). Läxor <b>1 h</b> och ett avsnitt av en <b>serie</b> (1 h). Du vaknar 06:45.', req: { laxor: 1, serie: 1 }, locked: { 20: 'traning' }, wake: 1845 },
  { text: 'Skolan slutar 16. Barnvakt hos grannen <b>17–20</b> (fast). Läxor <b>1 h</b> och <b>gaming 1 h</b>. Du vaknar 06:45.', req: { laxor: 1, gaming: 1 }, locked: { 15: 'skola', 17: 'barnvakt', 18: 'barnvakt', 19: 'barnvakt' }, wake: 1845 },
  { text: '<span class="tag">Kluring</span> Skolan slutar 16. Träning <b>18–19</b> (fast), läxor <b>2 h</b>, gaming <b>1 h</b> och en serie <b>1 h</b>. Du vaknar 06:30.', req: { laxor: 2, gaming: 1, serie: 1 }, locked: { 15: 'skola', 18: 'traning' }, wake: 1830 },
  { text: 'Middag med familjen <b>18–19</b> (fast). Läxor <b>1 h</b> och <b>träning 1 h</b> när du vill. Du vaknar 06:45.', req: { laxor: 1, traning: 1 }, locked: { 18: 'middag' }, wake: 1845 },
];
function score(ev, sc) {
  const m = model(ev); const h = m.sleep / 60;
  const sleepPts = Math.round(Math.max(0, Math.min(1, (h - 6) / 3)) * 50);
  const latPts = Math.round(Math.max(0, 25 - Math.max(0, m.lat - 20) / 2));
  const need = Object.entries(sc.req); let have = 0; let tot = 0; const miss = [];
  for (const [a, n] of need) { const c = Object.values(ev.slots).filter((x) => x === a).length - Object.values(sc.locked).filter((x) => x === a).length; tot += n; have += Math.min(n, c); if (c < n) miss.push(`${ACTS[a].name} ${n - c} h till`); }
  const todoPts = Math.round(25 * have / tot);
  return { m, total: sleepPts + latPts + todoPts, sleepPts, latPts, todoPts, miss };
}
function startPlan() {
  const scen = [...shuffle(SCEN.slice(0, 6)).slice(0, 3), shuffle(SCEN.slice(6))[0]];
  const dots = dotsUI($('p-dots'), 4); const res = []; const scores = []; let i = 0; let got = 0;
  $('p-end').innerHTML = ''; dots.set(res);
  const next = () => {
    if (i >= scen.length) {
      const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
      $('p-count').textContent = ''; $('p-task').innerHTML = ''; $('p-tl').innerHTML = ''; $('p-side').innerHTML = '';
      finish('plan', got, 4, $('p-end'), endText(`kvällar med minst 80 poäng.<div class="profile"><b>Din kvällsprofil:</b> ${avg} poäng i snitt (${scores.join(' · ')})</div>`, 'planera en vardagskväll så att träning, läxor och nöje får plats och sömnen räcker – och motivera dina val (IDH.7-9.3.1, IDH.7-9.3.5).') + '<p class="cannow"><b>Diskutera:</b> Vilken kväll var svårast att få ihop – och vad skulle du välja bort i verkligheten? Vad missar modellen?</p>');
      return;
    }
    const sc = scen[i]; $('p-count').textContent = `${i + 1}/4`;
    const ev = { slots: { ...sc.locked }, bed: 1380, wake: sc.wake, phone: false, half: 5 };
    const locked = Object.fromEntries(Object.keys(sc.locked).map((k) => [k, true]));
    $('p-task').innerHTML = `<p class="question">${sc.text}</p><p class="fine">Poäng: sömnens längd (50) + hur snabbt du somnar (25) + att allt blir gjort (25). Minst 80 = ⭐.</p><div class="row"><button class="primary" type="button" id="p-done">Klar – räkna poäng</button><span id="p-live" class="fine" aria-live="polite"></span></div><p class="feedback" id="p-fb" aria-live="assertive"></p><button class="primary" type="button" id="p-next" hidden>${i < 3 ? 'Nästa kväll' : 'Se resultatet'}</button>`;
    const live = () => { const s = score(ev, sc); $('p-live').textContent = s.miss.length ? `Kvar att lägga in: ${s.miss.join(', ')}` : 'Allt inlagt ✔'; };
    timeline($('p-tl'), $('p-side'), ev, { palette: ['laxor', 'traning', 'gaming', 'serie', 'energi', 'stor'], editable: true, locked, onChange: live });
    live();
    $('p-done').onclick = () => {
      const s = score(ev, sc); const ok = s.total >= 80;
      const tips = [];
      if (s.miss.length) tips.push(`Allt är inte gjort: ${s.miss.join(', ')}.`);
      if (s.sleepPts < 40) tips.push(`Sömnen blir ${dur(s.m.sleep)}. Tidigare läggdags eller mindre som skjuter upp sömnen?`);
      if (s.latPts < 20) tips.push(`Det tar ${s.m.lat} min att somna. Titta på listan: ${s.m.reasons.filter((r) => r[0] > 0).map((r) => r[1]).join('; ')}.`);
      $('p-fb').className = 'feedback ' + (ok ? 'ok' : 'no');
      $('p-fb').innerHTML = `${ok ? '✔' : '✘'} <b>${s.total} poäng</b> – sömn ${s.sleepPts}/50, insomning ${s.latPts}/25, gjort ${s.todoPts}/25. ${ok ? 'Bra kväll!' : 'Ändra och tryck igen – eller gå vidare.'} ${tips.join(' ')}`;
      sound(ok);
      if (!ok) G.sk('hint');
      $('p-done').dataset.tries = (+$('p-done').dataset.tries || 0) + 1;
      $('p-done').dataset.last = s.total;
      $('p-next').hidden = false;
    };
    $('p-next').onclick = () => { const s = +$('p-done').dataset.last; scores.push(s); const ok = s >= 80; res.push(ok); if (ok) got++; dots.set(res); i++; next(); };
  };
  next();
}
