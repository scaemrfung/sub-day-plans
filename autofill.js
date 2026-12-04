/* Auto-fill for Sub Day Plans: which Music, Health, PE, Grade 4 Tech and Kindergarten Social Studies
   lesson is taught on a date.
   Uses school-year.js (calendar), the PE Playbook's school-year.js (PE week plan) and
   lesson-catalog.js (lesson titles from the sites).
   Grade 1 Music, Grade 5 Health, PE, Grade 4 Tech (4A, 4B, 4C) and Kindergarten Social Studies
   (Wednesday KA/KC or KB/KD) are filled. Library and Grade 6 Tech stay manual. Every filled
   block can still be edited, swapped or reset. */
(function () {
  "use strict";
  var BASE = "https://scaemrfung.github.io";
  var WD = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  var SY = function () { return window.SCHOOL_YEAR; };
  /* PE week plan: read from the PE Playbook's own school-year.js (loaded first in index.html,
     it sets window.PE_SCHOOL_YEAR), so both sites always agree. Falls back to the copy here. */
  var PEY = function () { var P = window.PE_SCHOOL_YEAR; return P && P.peWeek ? P : SY(); };
  /* PE refs: month/w = the lesson set taught (the PE plan's month and week, used for the lesson
     content); calMonth/calW = the school week's month and week on the PE site. A week belongs to
     the month it starts in, so Week 5 (Sept 28–Oct 1) is "September W5" and teaches the October
     plan's first set. Where a lesson set is on the PE site: the school week that teaches it, or
     the month page's extra lessons when no school week does this year. */
  function peWhere(ref) {
    if (ref.calMonth) return { month: ref.calMonth, w: ref.calW, name: ref.name || "", hash: "#week-" + ref.calW, tag: ref.calMonth + " W" + ref.calW };
    var P = PEY(), list = P.peWeekList ? P.peWeekList() : [], x = null;
    for (var i = 0; i < list.length; i++) if (!list[i].startup && list[i].planMonth === ref.month && list[i].planW === ref.w) { x = list[i]; break; }
    if (x) return { month: x.month, w: x.w, name: x.name, hash: "#week-" + x.w, tag: x.month + " W" + x.w };
    return { month: ref.month, w: 0, name: "", hash: "#extra-" + ref.w, tag: ref.month + " extra lessons" };
  }
  /* "Week 5 · Football (September W5)". */
  function peName(ref) {
    if (ref.startup) return (ref.name ? ref.name + " (" : "") + ref.calMonth + " W" + ref.calW + ", start-up week" + (ref.name ? ")" : "");
    var at = peWhere(ref);
    return at.name ? at.name + " (" + at.tag + ")" : at.tag;
  }
  var CAT = function () { return window.LESSON_CATALOG || { health: {}, music: {}, pe: {}, kpe: [], g4tech: {}, kss: {} }; };
  /* Kindergarten PE (PE Playbook kindergarten.html): one 30-minute lesson a week. Lesson n goes with the n-th PE school
     week, start-up week and the 1-day last week left out, exactly as the Playbook's own build does. */
  function isK(cls) { return /^K[A-D]?$/i.test(String(cls || "").trim()); }
  function kWeeks() { var P = PEY(); return (P.peWeekList ? P.peWeekList() : []).filter(function (x) { return !x.startup && x.days && x.days.length > 1; }); }
  var MON3 = ["Jan", "Feb", "Mar", "Apr", "May", "June", "July", "Aug", "Sept", "Oct", "Nov", "Dec"];
  function kMonLabel(x) {
    if (!x || !x.start) return "";
    var d = new Date(x.start + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
    return "Week of Mon " + MON3[d.getUTCMonth()] + " " + d.getUTCDate();
  }
  var MONTHS = ["September", "October", "November", "December", "January", "February", "March", "April", "May", "June"];
  var BAND = { g12: "Grade 1–2", g34: "Grade 3–4", g56: "Grade 5–6" };

  function wd(iso) { return WD[new Date(iso + "T12:00:00").getDay()]; }
  function srcOf(b) {
    if (!b || b.type !== "class" || b.duty) return null;
    var s = String(b.subject || "").trim().toLowerCase();
    if (s === "music" && /^1[A-D]$/i.test(b.cls || "")) return "music";
    if (s === "health" && /^5/.test(b.cls || "")) return "health";
    if (s === "pe") return "pe";
    if (s === "tech" && /^4[A-C]$/i.test(b.cls || "")) return "tech";
    if (s === "social" && /K[A-D]/i.test(b.cls || "")) return "kss";
    return null;
  }
  function band(cls) {
    var g = String(cls || "").charAt(0).toUpperCase();
    if (g === "K" || g === "1" || g === "2") return "g12";
    if (g === "3" || g === "4") return "g34";
    return "g56";
  }
  /* The n-th class of this subject for this class in the school week (school days only). */
  function nthInWeek(date, week, b, days) {
    var subj = String(b.subject || "").toLowerCase(), list = [];
    (week.days || []).forEach(function (d) {
      var dd = days[wd(d)];
      (dd && dd.blocks || []).forEach(function (x) {
        if (String(x.subject || "").toLowerCase() === subj && x.cls === b.cls && x.type === "class") list.push(d + " " + x.start);
      });
    });
    var me = list.indexOf(date + " " + b.start);
    return { n: me < 0 ? 1 : me + 1, of: Math.max(list.length, 1) };
  }
  function short(week) { return week && week.note ? week.note : ""; }

  /* Grade 4 Tech year map (Grade4-Tech content/lessons.py "window" field). The site calls these
     suggested blocks "approximate only" and "not a booked calendar." Early = days 1–15 of that
     month, late = day 16 to the end. Special cases taken from the same windows: Aug 31 (first
     school day) counts as Early September, as the PE calendar already does; there is no Late
     December lesson, so any December school days after the 15th stay on Lesson 7; "January,
     after the break" is January 1–15 (school resumes after Christmas Break); Lesson 18 covers
     all of June.
     4A, 4B and 4C always share one lesson in a school week: the Early/Late rule is applied to
     that week's Monday, even if Monday is a holiday, so a week that spans two months follows
     the starting month (same idea as the school calendar). */
  function weekMonday(iso) {
    var d = new Date(iso + "T12:00:00Z");
    if (isNaN(d.getTime())) return iso;
    d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
    return d.toISOString().slice(0, 10);
  }
  /* PE weekly plans (PE Playbook weekly-plans.html, copied into lesson-catalog.js): only weeks the
     plans moved away from the PE calendar are listed, e.g. a Christmas Concert practice week with no PE,
     or a set taught a week later. Those weeks follow the weekly plan; every other week uses the calendar. */
  var WP_URL = BASE + "/pe-playbook/weekly-plans.html#week-";
  function wpOf(date) { var W = CAT().weeklyPlans || {}, k = weekMonday(date); return W[k] ? { key: k, plan: W[k] } : null; }
  function techLessonNum(iso) {
    if (!iso) return 0;
    iso = weekMonday(iso);
    var mo = +iso.slice(5, 7), d = +iso.slice(8, 10);
    if (mo === 8) { mo = 9; d = 1; }
    var early = d <= 15;
    if (mo === 9) return early ? 1 : 2;
    if (mo === 10) return early ? 3 : 4;
    if (mo === 11) return early ? 5 : 6;
    if (mo === 12) return 7;
    if (mo === 1) return early ? 8 : 9;
    if (mo === 2) return early ? 10 : 11;
    if (mo === 3) return early ? 12 : 13;
    if (mo === 4) return early ? 14 : 15;
    if (mo === 5) return early ? 16 : 17;
    if (mo === 6) return 18;
    return 0;
  }

  /* Kindergarten Social Studies (kindergarten-social-studies/school-year.js): one 30-minute
     lesson every two school weeks. School weeks are counted from this site's school-year.js,
     which matches that site's calendar. Lesson n is cycle n (school weeks 2n-1 and 2n).
     Lessons 1–18 fill the first 18 cycles; school weeks 37–40 (June 7–28) are review and
     reassessment of Lesson 18. Both classes in a fortnight get the same lesson. Wednesday
     slots alternate by school week (see SOCIAL_ROTATION in schedule.js). */
  function kssOf(date) {
    var S = SY();
    if (!date || !S || S.closedReason(date)) return null;
    var st = S.status(date), week = st.week;
    if (!week) return null;
    var cycle = Math.ceil(week.n / 2), review = cycle > 18, n = review ? 18 : cycle;
    if (!(CAT().kss || {})[n]) return null;
    var weeks = S.weeks || [], a = weeks[2 * cycle - 2], b = weeks[2 * cycle - 1] || a;
    var range = a && b ? (a.start === b.start ? (a.range || a.start) : (a.range || a.start) + " / " + (b.range || b.end)) : (week.range || "");
    return { src: "kss", n: n, review: review, cycle: cycle, range: range, weekNote: short(week) };
  }

  /* Default lesson reference for this block on this date (null = manual block). */
  function resolve(date, b, days) {
    var src = srcOf(b), S = SY();
    if (!src || !date || !S || S.closedReason(date)) return null;
    var st = S.status(date), week = st.week;
    if (!week) return null;
    var wp = src === "pe" ? wpOf(date) : null;
    if (wp && wp.plan.noPe) return { src: "pe", noPe: true, wpKey: wp.key, wpTitle: wp.plan.title, wpNote: wp.plan.note, weekNote: short(week), range: week.range };
    if (src === "pe" && isK(b.cls)) {
      var kw = kWeeks(), ki = -1;
      for (var q = 0; q < kw.length; q++) if (kw[q].days.indexOf(date) >= 0) { ki = q; break; }
      if (ki >= 0 && (CAT().kpe || [])[ki]) {
        /* A combined grade class (e.g. KC (1C)) keeps its own regular PE plan, exactly as before the Kindergarten page. */
        var wr = b.with && !isK(b.with) ? resolve(date, { cls: b.with, with: "", subject: b.subject, type: b.type, start: b.start }, days) : null;
        return { src: "pe", k: true, kn: ki + 1, weekNote: short(week), range: week.range, withCls: wr ? b.with : "", withRef: wr };
      }
      /* start-up week or the 1-day last week: no Kindergarten lesson, so the regular PE plan below fills it */
    }
    if (src === "pe" && wp && wp.plan.days && wp.plan.days[date]) {
      var wd2 = wp.plan.days[date], hm = /#w(\d+)-c\d+/.exec(wd2.href || ""), wn = (/Week (\d+)/.exec(wp.plan.title || "") || [])[1];
      var nm = (wp.plan.theme ? wp.plan.theme + " " : "") + (wn ? "Week " + wn : "");
      var base = { src: "pe", wpKey: wp.key, wpTitle: wp.plan.title, name: nm, weekNote: short(week), range: week.range, of: 4, planNote: "" };
      if (wd2.special) { base.wpDay = wd2; base.special = true; return base; }
      base.month = wd2.month; base.w = wd2.w; base.c = wd2.c; base.n = wd2.c;
      if (hm) { base.calMonth = wd2.month; base.calW = +hm[1]; }
      return base;
    }
    if (src === "pe") {
      var p = PEY().peWeek(date);
      if (!p || !p.month) return null;
      /* Class number = the day's place among this week's school days (closures skipped), same for
         every class, as in the PE Playbook weekly plans (Day 1 = Class 1 ... Day 4 = Class 4).
         A 5th school day repeats Class 4 (the Playbook plans make it an apply-the-week day). */
      var sd = (p.days && p.days.length ? p.days : week.days) || [], di = sd.indexOf(date);
      var pos = { n: di < 0 ? 1 : di + 1, of: Math.max(sd.length, 1) };
      return { src: "pe", month: p.planMonth || p.month, w: p.planMonth ? p.planW : p.w, calMonth: p.month, calW: p.w, startup: p.planMonth ? !!p.startup : !p.w,
        name: p.name || (p.schoolWeek ? "Week " + p.schoolWeek : ""), c: Math.min(pos.n, 4), n: pos.n, of: pos.of, planNote: p.planNote || "", weekNote: short(week), range: week.range };
    }
    if (src === "tech") {
      var tn = techLessonNum(date);
      if (!tn || !(CAT().g4tech || {})[tn]) return null;
      return { src: "tech", n: tn, weekNote: short(week), range: week.range };
    }
    if (src === "kss") return kssOf(date);
    var ref = { src: src, kind: st.kind, week: st.lesson || 1, weekNote: short(week), range: week.range, message: st.message || "" };
    if (src === "music") {
      var mp = nthInWeek(date, week, b, days);
      ref.cls = Math.min(mp.n, 3); ref.of = mp.of;
    }
    return ref;
  }

  function musicContent(ref, b) {
    var M = CAT().music[ref.week] || {}, url = BASE + "/Grade-1-Music/week/" + ref.week + "/";
    var link = { label: "Grade 1 Music · Week " + ref.week, url: url };
    if (ref.kind === "catchup" || ref.kind === "yearend") {
      return { lesson: (ref.kind === "yearend" ? "Last day of school" : "Catch-up week") + " — Grade 1 Music (no new lesson)",
        materials: "Nothing new. The songs are in the Studio (Copycat songs).",
        instructions: (ref.message ? ref.message + " " : "") + "Sing songs the class knows from Week " + ref.week + " and earlier (Studio → Copycat songs), then play a favourite singing game.",
        links: [link, { label: "Grade 1 Music · Copycat songs", url: BASE + "/Grade-1-Music/studio/#copycat" }] };
    }
    var k = ref.cls || 1, of = ref.of || 3, C = (M.c || [])[k - 1];
    var DL = ["Day 1 (Prepare)", "Day 2 (Practice)", "Day 3 (Transfer)"], dl = DL[k - 1] || DL[0];
    var rule = of >= 3 ? dl : of === 2 ? dl + " (short week: teach Day 1 and Day 2, drop Day 3)" : "Day 1 (Prepare) only (1 music class this week)";
    var steps = C ? C.i.map(function (x) { return x[1] + " (" + x[0] + " min)"; }).join(" → ") : "";
    return {
      lesson: "Grade 1 Music · Week " + ref.week + (M.t ? ": " + M.t : "") + " — " + rule,
      materials: C && C.b ? C.b : "See the week page.",
      instructions: "Open the Week " + ref.week + " page on the projector and go to “This week in 3 classes” → " + dl + "." + (steps ? " Plan: " + steps + "." : "") +
        (ref.weekNote ? " " + ref.weekNote + "." : ""),
      links: [link]
    };
  }
  function healthContent(ref) {
    var H = CAT().health[ref.week] || [], url = BASE + "/grade5health/week/" + ref.week + "/";
    var link = { label: "Grade 5 Health · Week " + ref.week, url: url };
    if (ref.kind === "catchup" || ref.kind === "yearend") {
      return { lesson: (ref.kind === "yearend" ? "Last day of school" : "Catch-up week") + " — Grade 5 Health (no new lesson)",
        materials: "Nothing new.",
        instructions: (ref.message ? ref.message + " " : "") + "Review Week " + ref.week + " from the site: re-read the key ideas together and let students finish the worksheet.",
        links: [link] };
    }
    return {
      lesson: "Grade 5 Health · Week " + ref.week + (H[0] ? ": " + H[0] : ""),
      materials: "Week " + ref.week + " worksheet (print it from the week page) and the projector.",
      instructions: (H[1] ? "Focus: " + H[1] + ". " : "") + "Open the Week " + ref.week + " page on the projector and follow the lesson steps in order, then the worksheet." + (ref.weekNote ? " " + ref.weekNote + "." : ""),
      links: [link]
    };
  }
  function kContent(ref, b) {
    var L = (CAT().kpe || [])[ref.kn - 1], ml = kMonLabel(kWeeks()[ref.kn - 1]);
    var link = { label: "PE Playbook · Kindergarten Lesson " + ref.kn, url: BASE + "/pe-playbook/kindergarten.html#k" + ref.kn };
    if (!L) return { lesson: "Kindergarten PE · Lesson " + ref.kn, materials: "", instructions: "See the Kindergarten PE page.", links: [link] };
    return {
      lesson: "Kindergarten PE · Lesson " + ref.kn + (ml ? " (" + ml + ")" : "") + " — " + L[0],
      materials: L[1],
      instructions: "Warm-up (0–5 min): " + L[2] + " Explore the move (5–12 min): " + L[3] + " Game (12–25 min): " + L[4] +
        " Cool-down and check-in (25–30 min): " + L[5] + (L[6] ? " Cues: " + L[6] + "." : "") + (L[7] ? " Safety: " + L[7] : "") +
        (ref.weekNote ? " " + ref.weekNote + "." : ""),
      links: [link]
    };
  }
  /* Kindergarten lesson for the K class, plus the combined grade class's own unchanged PE plan. */
  function kBlockContent(ref, b) {
    var c = kContent(ref, b);
    if (!ref.withRef) return c;
    var g = peContent(ref.withRef, { cls: ref.withCls, with: "" }), n = ref.withCls;
    return {
      lesson: (b && b.cls || "K") + ": " + c.lesson + " | " + n + ": " + g.lesson,
      materials: (b && b.cls || "K") + ": " + c.materials + " | " + n + ": " + g.materials,
      instructions: (b && b.cls || "K") + ": " + c.instructions + " | " + n + ": " + g.instructions,
      links: c.links.concat(g.links)
    };
  }
  function peContent(ref, b) {
    if (ref.noPe) {
      return { lesson: "Christmas Concert practice week – no PE",
        materials: "None.",
        instructions: (ref.wpNote || "This week is Christmas Concert practice week. There is no PE this week.") + (ref.range ? " (" + ref.range + ")" : ""),
        links: [{ label: "PE Playbook · Weekly plan: " + (ref.wpTitle || "Christmas Concert practice week"), url: WP_URL + ref.wpKey }] };
    }
    if (ref.special) {
      var D = ref.wpDay || {}, wl = { label: "PE Playbook · Weekly plan: " + ref.wpTitle, url: WP_URL + ref.wpKey };
      var gl = D.gameUrl ? [{ label: "PE Playbook · " + D.title, url: BASE + "/pe-playbook/" + D.gameUrl }] : [];
      return { lesson: "PE · " + (ref.name ? ref.name + " · " : "") + D.title + (D.earlyDismissal ? " (early dismissal)" : ""),
        materials: D.equipment || "See the weekly plan.",
        instructions: (D.purpose ? D.purpose + " " : "") + (D.bands ? "This week: " + D.bands + " " : "") + "Follow the day's plan on the PE Playbook weekly plan." + (ref.weekNote ? " " + ref.weekNote + "." : ""),
        links: gl.concat([wl]) };
    }
    if (ref.k) return kBlockContent(ref, b);
    var M = CAT().pe[ref.month] || { w: {} };
    var at = ref.startup ? { month: ref.calMonth, hash: "#week-" + ref.calW, tag: ref.calMonth + " W" + ref.calW } : peWhere(ref);
    var url = BASE + "/pe-playbook/month-" + at.month.toLowerCase() + ".html" + (ref.wpKey && ref.calW ? "#w" + ref.calW + "-c" + ref.c : at.hash);
    var link = { label: "PE Playbook · " + at.tag, url: url };
    if (ref.startup || !ref.w) {
      return { lesson: "PE · " + (ref.name ? ref.name + " · " : "") + "Start-up week: gym routines, signals and name games",
        materials: "Pinnies and soft balls from the equipment room.",
        instructions: (ref.planNote ? ref.planNote + " " : "") + "Practise the freeze signal, lining up and safe spacing, then play a name or tag game from the PE Playbook Big-Group Games page.",
        links: [link, { label: "PE Playbook · Big-Group Games", url: BASE + "/pe-playbook/games.html" }] };
    }
    var L = (M.w[ref.w] || {})[ref.c];
    if (!L) return { lesson: "PE · " + peName(ref) + " · Class " + ref.c, materials: "", instructions: "See the month page.", links: [link] };
    var bd = band(b.cls), bd2 = b.with ? band(b.with) : null, gi = { g12: 6, g34: 7, g56: 8 };
    var ver = (L[gi[bd]] ? BAND[bd] + ": " + L[gi[bd]] + ". " : "") + (bd2 && bd2 !== bd && L[gi[bd2]] ? BAND[bd2] + " (" + b.with + "): " + L[gi[bd2]] + ". " : "");
    var of = ref.of || 4, cnote = ref.n > 4 ? " (school day " + ref.n + ": repeat Class 4)" : of < 4 && of > 1 ? " (" + of + "-day school week)" : "";
    return {
      lesson: "PE · " + peName(ref) + " · Class " + ref.c + cnote + " — " + L[0] + (L[1] ? " (" + L[1] + ")" : ""),
      materials: "Equipment is listed on the lesson card (PE Playbook month page).",
      instructions: "Warm-up: " + L[2] + " Skill: " + L[3] + " Game: " + L[4] + " Cool-down: " + L[5] + (ver ? " " + ver : "") +
        (ref.planNote ? " Note: " + ref.planNote + "." : "") + (ref.weekNote ? " " + ref.weekNote + "." : ""),
      links: ref.wpKey ? [link, { label: "PE Playbook · Weekly plan: " + ref.wpTitle, url: WP_URL + ref.wpKey }] : [link]
    };
  }
  function techContent(ref) {
    var L = (CAT().g4tech || {})[ref.n] || {}, slug = L.slug || ("0" + ref.n).slice(-2);
    var url = BASE + "/Grade4-Tech/lesson/" + slug + "/";
    var ppt = BASE + "/Grade4-Tech/assets/pptx/grade4-tech-lesson" + slug + ".pptx";
    var flex = L.kind === "flex" ? " (flex review)" : "";
    var links = [
      { label: "Grade 4 Tech · Lesson " + ref.n, url: url },
      { label: "Lesson " + ref.n + " PowerPoint", url: ppt }
    ];
    if (L.sourceUrl) links.push({ label: "Common Sense: " + (L.sourceTitle || "lesson"), url: L.sourceUrl });
    return {
      lesson: "Grade 4 Tech · Lesson " + ref.n + flex + (L.title ? ": " + L.title : "") + (L.window ? " — " + L.window : ""),
      materials: (L.materials ? L.materials : "The lesson page, the PowerPoint, a board and a timer.") + " No Chromebooks.",
      instructions: "This is a 30-minute teacher-led lesson (5 minutes opening, 8 minutes explain, 12 minutes activity, 5 minutes check). No Chromebooks. Open the Lesson " + ref.n + " page on the projector, or use the PowerPoint, and follow the steps on the page." +
        (L.question ? " Big question: " + L.question : "") +
        (L.summary ? " " + L.summary : "") +
        (L.sub ? " For a sub: " + L.sub : "") +
        " The year map is approximate (about every two weeks); if the class is on a different lesson, use Swap lesson." +
        (ref.weekNote ? " " + ref.weekNote + "." : ""),
      links: links
    };
  }
  function kssContent(ref) {
    var L = (CAT().kss || {})[ref.n] || {};
    var url = BASE + "/kindergarten-social-studies/week/" + ref.n + "/";
    var links = [{ label: "Kindergarten Social Studies · Lesson " + ref.n, url: url }];
    if (L.chalkie) links.push({ label: "Lesson " + ref.n + " Chalkie slides", url: L.chalkie });
    if (ref.review) links.push({ label: "Kindergarten Social Studies · Year map", url: BASE + "/kindergarten-social-studies/" });
    var span = ref.range ? " — " + ref.range : "";
    var head = ref.review
      ? "Kindergarten Social Studies · Review and reassessment (Lesson 18" + (L.title ? ": " + L.title : "") + ")" + span
      : "Kindergarten Social Studies · Lesson " + ref.n + (L.title ? ": " + L.title : "") + (L.unit ? " (" + L.unit + ")" : "") + span;
    var reviewNote = ref.review
      ? " All 18 lessons are done. Revisit any lesson, or reassess with Lesson 18. "
      : " ";
    return {
      lesson: head,
      materials: L.materials || "Materials and printables are in the Social Studies bin and linked on the lesson page.",
      instructions: (ref.review ? reviewNote : "") + "This is a 30-minute Kindergarten Social Studies lesson (5 minutes warm-up, 10 minutes teach, 10 minutes activity, 5 minutes close). Open the Lesson " + ref.n + " page on the projector and follow the steps." +
        (L.focus ? " Today's focus: " + L.focus : "") +
        (L.sub ? " For a sub: " + L.sub : "") +
        (ref.weekNote ? " " + ref.weekNote + "." : ""),
      links: links
    };
  }
  function content(ref, b) {
    if (!ref) return null;
    var c = ref.src === "music" ? musicContent(ref, b) : ref.src === "health" ? healthContent(ref, b) : ref.src === "tech" ? techContent(ref) : ref.src === "kss" ? kssContent(ref) : peContent(ref, b);
    c.lesson = c.lesson.replace(/\.\./g, "."); c.instructions = c.instructions.replace(/\.\.+/g, ".").replace(/\s+/g, " ").trim();
    return c;
  }
  function refLabel(ref) {
    if (!ref) return "";
    if (ref.src === "pe" && ref.noPe) return "Christmas Concert practice week – no PE";
    if (ref.src === "pe" && ref.special) return (ref.name ? ref.name + " · " : "") + (ref.wpDay && ref.wpDay.title || "");
    if (ref.src === "pe" && ref.k) return "Kindergarten PE · Lesson " + ref.kn + (ref.withRef ? " · " + ref.withCls + ": " + refLabel(ref.withRef) : "");
    if (ref.src === "pe") return peName(ref) + (ref.startup ? "" : " · Class " + ref.c);
    if (ref.src === "tech") {
      var T = (CAT().g4tech || {})[ref.n] || {};
      return "Lesson " + ref.n + (T.title ? ": " + T.title : "");
    }
    if (ref.src === "kss") {
      var K = (CAT().kss || {})[ref.n] || {};
      return (ref.review ? "Review · " : "") + "Lesson " + ref.n + (K.title ? ": " + K.title : "");
    }
    if (ref.kind === "catchup") return "Catch-up (after Week " + ref.week + ")";
    if (ref.kind === "yearend") return "Last day";
    return "Week " + ref.week + (ref.src === "music" ? " · " + ["Day 1 (Prepare)", "Day 2 (Practice)", "Day 3 (Transfer)"][(ref.cls || 1) - 1] : "");
  }
  /* Swap: build a reference from picker values, keeping the date's context notes. */
  function pickRef(def, src, v) {
    var r = { src: src, weekNote: def && def.weekNote || "", range: def && def.range || "" };
    if (src === "pe" && def && def.k && v.kn) { r.k = true; r.kn = +v.kn || 1; r.withCls = def.withCls; r.withRef = def.withRef; return r; }
    if (src === "pe") {
      var set = v.pw ? String(v.pw).split("|") : [v.month, v.w]; // v.month/v.w: picks saved before Sept 27, 2026 (plan month and week)
      r.month = set[0]; r.w = +set[1] || 1; r.c = +v.c || 1; r.of = 4; r.planNote = "";
    }
    else if (src === "tech") { r.n = +v.n || 1; }
    else if (src === "kss") { r.n = +v.n || 1; r.review = false; }
    else { r.kind = "lesson"; r.week = +v.week; if (src === "music") { r.cls = +v.cls; r.of = 3; } }
    return r;
  }
  function pickerHTML(src, ref, esc) {
    function sel(name, opts, cur, label) {
      return '<select data-pick="' + name + '" aria-label="' + label + '">' + opts.map(function (o) {
        var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o;
        return '<option value="' + esc(v) + '"' + (String(v) === String(cur) ? " selected" : "") + ">" + esc(t) + "</option>";
      }).join("") + "</select>";
    }
    var weeks = []; for (var i = 1; i <= 36; i++) {
      var t = src === "music" ? (CAT().music[i] || {}).t : (CAT().health[i] || [])[0];
      weeks.push([i, "Week " + i + (t ? ": " + (t.length > 34 ? t.slice(0, 33) + "…" : t) : "")]);
    }
    if (src === "music") return sel("week", weeks, ref.week, "Music week") + sel("cls", [[1, "Day 1 (Prepare)"], [2, "Day 2 (Practice)"], [3, "Day 3 (Transfer)"]], ref.cls || 1, "Music day");
    if (src === "health") return sel("week", weeks, ref.week, "Health week");
    if (src === "tech") {
      var to = [];
      for (var n = 1; n <= 18; n++) {
        var L = (CAT().g4tech || {})[n] || {}, t = L.title || "";
        to.push([n, "Lesson " + n + (L.kind === "flex" ? " (flex)" : "") + (t ? ": " + (t.length > 34 ? t.slice(0, 33) + "…" : t) : "") + (L.window ? " — " + L.window : "")]);
      }
      return sel("n", to, ref.n || 1, "Grade 4 Tech lesson");
    }
    if (src === "kss") {
      var ko = [];
      for (var kn = 1; kn <= 18; kn++) {
        var KL = (CAT().kss || {})[kn] || {}, kt = KL.title || "";
        ko.push([kn, "Lesson " + kn + (kt ? ": " + (kt.length > 34 ? kt.slice(0, 33) + "…" : kt) : "")]);
      }
      return sel("n", ko, ref.n || 1, "Kindergarten Social Studies lesson");
    }
    if (src === "pe" && ref.k) {
      var kw = kWeeks(), ko = (CAT().kpe || []).map(function (l, i) { var t = l[0]; return [i + 1, "Lesson " + (i + 1) + ": " + (t.length > 34 ? t.slice(0, 33) + "…" : t) + (kw[i] ? " (" + kMonLabel(kw[i]).replace("Week of ", "") + ")" : "")]; });
      return sel("kn", ko, ref.kn || 1, "Kindergarten PE lesson");
    }
    /* PE: pick the lesson set by school week (as on the PE site), then any extra sets. */
    var P = PEY(), sets = [], seen = {};
    (P.peWeekList ? P.peWeekList() : []).forEach(function (x) {
      var k = x.planMonth + "|" + x.planW;
      if (x.startup || seen[k]) return; seen[k] = 1;
      sets.push([k, x.name + " (" + x.month + " W" + x.w + ")"]);
    });
    MONTHS.forEach(function (m) {
      (P.peExtras ? P.peExtras(m) : []).forEach(function (ex) {
        var k = ex.planMonth + "|" + ex.planW;
        if (!seen[k]) { seen[k] = 1; sets.push([k, m + " extra lessons"]); }
      });
    });
    return sel("pw", sets, (ref.month || "") + "|" + (ref.w || 1), "PE week") +
      sel("c", [[1, "Class 1"], [2, "Class 2"], [3, "Class 3"], [4, "Class 4"]], ref.c || 1, "PE class");
  }
  /* One line about the date for the day heading. */
  function daySummary(date) {
    var S = SY(); if (!S || !date) return "";
    var closed = S.closedReason(date);
    if (closed) return "No school: " + closed;
    var st = S.status(date), p = PEY().peWeek(date), w = st.week, parts = [];
    if (!w) return "";
    parts.push("School week " + w.n + " (" + w.range + ")");
    if (st.kind === "lesson") parts.push("Music & Health: Week " + st.lesson);
    else if (st.kind === "catchup") parts.push("Music & Health: catch-up week (no new lesson)");
    else if (st.kind === "yearend") parts.push("Last day of school");
    var wps = wpOf(date);
    if (wps && wps.plan.noPe) parts.push("PE: Christmas Concert practice week – no PE");
    else if (wps && wps.plan.days) parts.push("PE: " + wps.plan.title.replace(/^.*? · /, "") + " (weekly plan)");
    else if (p && p.month) parts.push("PE: " + peName({ month: p.planMonth, w: p.planW, calMonth: p.month, calW: p.w, startup: !!p.startup, name: p.name || "" }));
    var tn = techLessonNum(date), TL = (CAT().g4tech || {})[tn];
    if (tn && TL) parts.push("Grade 4 Tech: Lesson " + tn + (TL.title ? " — " + TL.title : ""));
    var ks = kssOf(date);
    if (ks) {
      var KL = (CAT().kss || {})[ks.n] || {};
      parts.push("K Social Studies: " + (ks.review ? "Review · " : "") + "Lesson " + ks.n + (KL.title ? " — " + KL.title : ""));
    }
    if (w.note) parts.push(w.note);
    return parts.join(" · ");
  }
  window.SubAutofill = { srcOf: srcOf, resolve: resolve, content: content, refLabel: refLabel, pickRef: pickRef, pickerHTML: pickerHTML, daySummary: daySummary };
})();
