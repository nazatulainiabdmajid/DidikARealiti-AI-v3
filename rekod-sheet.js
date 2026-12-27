/* RekodSheet · rekod prestasi murid ke Google Sheet untuk aplikasi DidikARealiti AI
   © 2026 FTSM, Universiti Kebangsaan Malaysia · CC BY-NC-SA 4.0

   Cara guna (letak SELEPAS ai-adaptif.js jika aplikasi menggunakannya):
     <script src="https://nazatulainiabdmajid.github.io/DidikARealiti_AI/rekod-sheet.js"></script>
     RekodSheet.sediakan({
       aplikasi: "Haiwan Bertelur atau Beranak",
       url: "https://script.google.com/macros/s/XXXX/exec"   // pautan Web App guru
     });
     RekodSheet.hantar({ fasa:"renung", item:"R1", soalan:"Haiwan mana bertelur?", jawapan:"ayam", betul:true });

   Apa yang dibuat secara automatik:
   - Minta kod murid (atau nama samaran) sekali sahaja, dan simpan dalam peranti.
   - Setiap jawapan kuiz AIAdaptif direkod: soalan, aras, betul pada cubaan pertama dan tahap AI.
   - Data disimpan dahulu dalam peranti; jika tiada internet, dihantar semula kemudian.
   Jangan masukkan nama penuh atau maklumat peribadi murid. */
(function () {
  "use strict";
  if (window.RekodSheet) return;

  var KC = "rekodsheet:cfg", KQ = "rekodsheet:q", KM = "rekodsheet:murid";
  var C = { aplikasi: document.title || "Aplikasi", url: "", minta: true, kelas: false };
  var Q = [], murid = { kod: "", kelas: "" }, sesi = Date.now().toString(36), timer = null, siap = false;
  var get = function (k, d) { try { return JSON.parse(localStorage.getItem(k) || "null") || d; } catch (e) { return d; } };
  var put = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  Q = get(KQ, []); murid = get(KM, murid);
  var simpanQ = function () { put(KQ, Q); };
  var pad = function (n) { return (n < 10 ? "0" : "") + n; };
  var masaTempatan = function () { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds()); };
  var teks = function (v) { if (v == null) return ""; var s = String(v).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(); return s.length > 300 ? s.slice(0, 300) + "…" : s; };

  /* ---------- gaya ---------- */
  function css() {
    if (document.getElementById("rsCss")) return;
    var s = document.createElement("style"); s.id = "rsCss";
    s.textContent = ".rs-chip{position:fixed;right:10px;bottom:10px;z-index:9998;font:600 13px/1.2 system-ui,sans-serif;background:#fff;color:#1d2433;border:1px solid #cfd6e2;border-radius:99px;padding:7px 12px;box-shadow:0 2px 10px #0002;cursor:pointer}" +
      ".rs-ov{position:fixed;inset:0;z-index:9999;background:#0b1424cc;display:grid;place-items:center;padding:16px}" +
      ".rs-box{background:#fff;color:#1d2433;border-radius:18px;padding:22px;width:min(380px,100%);font:16px/1.5 system-ui,sans-serif;box-shadow:0 20px 50px #0006}" +
      ".rs-box h3{margin:0 0 6px;font-size:20px}.rs-box p{margin:0 0 12px;color:#4b5567;font-size:14px}" +
      ".rs-box label{display:block;font-weight:700;font-size:14px;margin:10px 0 4px}" +
      ".rs-box input{width:100%;box-sizing:border-box;font:inherit;font-size:18px;padding:10px 12px;border:2px solid #cfd6e2;border-radius:10px;text-transform:uppercase}" +
      ".rs-box button{font:inherit;font-weight:700;border:0;border-radius:12px;padding:12px 16px;min-height:44px;cursor:pointer;margin-top:14px;width:100%;background:#1c63b8;color:#fff}" +
      ".rs-box button.rs-2{background:#eef2f7;color:#1d2433;margin-top:8px}.rs-box .rs-st{font-size:13px;color:#4b5567;margin-top:10px}";
    document.head.appendChild(s);
  }

  /* ---------- kod murid ---------- */
  function chip() {
    if (!C.minta || !document.body) return;
    var c = document.getElementById("rsChip");
    if (!c) { c = document.createElement("button"); c.id = "rsChip"; c.type = "button"; c.className = "rs-chip"; c.onclick = function () { tetingkap(true); }; document.body.appendChild(c); }
    c.textContent = "👤 " + (murid.kod || "Tiada kod") + (Q.length ? " · ⏳ " + Q.length : (C.url ? " · ☁️" : " · ⚠️"));
    c.title = C.url ? (Q.length ? Q.length + " rekod menunggu dihantar" : "Semua rekod dihantar") : "Pautan Google Sheet belum ditetapkan";
  }
  function tetingkap(tukar) {
    css();
    var ov = document.createElement("div"); ov.className = "rs-ov";
    ov.innerHTML = '<form class="rs-box"><h3>' + (tukar ? "Kod murid" : "Sebelum mula") + '</h3><p>Taip kod yang diberi oleh guru, contohnya M01. Jangan taip nama penuh.</p>' +
      '<label for="rsKod">Kod murid</label><input id="rsKod" maxlength="12" autocomplete="off" required>' +
      (C.kelas ? '<label for="rsKelas">Kelas</label><input id="rsKelas" maxlength="20" autocomplete="off">' : "") +
      '<button type="submit">Mula</button>' + (tukar ? '<button type="button" class="rs-2" id="rsUji">Uji hantar (guru)</button><div class="rs-st" id="rsSt"></div>' : "") + "</form>";
    document.body.appendChild(ov);
    var f = ov.querySelector("form"), k = ov.querySelector("#rsKod"), kl = ov.querySelector("#rsKelas");
    k.value = murid.kod || ""; if (kl) kl.value = murid.kelas || ""; setTimeout(function () { k.focus(); }, 50);
    var st = ov.querySelector("#rsSt");
    if (st) st.textContent = (C.url ? "Disambung ke Google Sheet." : "Pautan Google Sheet belum ditetapkan.") + " Menunggu dihantar: " + Q.length + ".";
    f.onsubmit = function (e) {
      e.preventDefault(); var v = k.value.trim().toUpperCase(); if (!v) return;
      var tukarKod = murid.kod && murid.kod !== v;
      murid = { kod: v, kelas: kl ? kl.value.trim().toUpperCase() : murid.kelas || "" }; put(KM, murid);
      ov.remove(); chip(); hantar({ fasa: "mula", catatan: tukarKod ? "tukar kod murid" : "kod murid dimasukkan" });
    };
    var u = ov.querySelector("#rsUji");
    if (u) u.onclick = function () { hantar({ fasa: "ujian_sambungan", catatan: "baris ujian" }); hantarSekarang(); st.textContent = C.url ? "Dihantar. Semak tab Data dalam Google Sheet dalam 10 saat." : "Tiada pautan: tambah url dalam RekodSheet.sediakan()."; };
  }

  /* ---------- hantar ---------- */
  function hantar(o) {
    o = o || {};
    var b = o.betul;
    Q.push({
      masa: masaTempatan(), aplikasi: C.aplikasi, kelas: murid.kelas || "", kod_murid: murid.kod || "-", sesi: sesi,
      fasa: teks(o.fasa), item: teks(o.item), soalan: teks(o.soalan), jawapan: teks(o.jawapan),
      betul: b === true || b === 1 ? 1 : (b === false || b === 0 ? 0 : ""),
      aras: o.aras == null ? "" : teks(o.aras), tahap_ai: o.tahap_ai == null ? tahapAI() : teks(o.tahap_ai),
      petunjuk: o.petunjuk == null ? "" : o.petunjuk, masa_s: o.masa_s == null ? "" : Math.round(o.masa_s * 10) / 10,
      catatan: teks(o.catatan)
    });
    if (Q.length > 2000) Q = Q.slice(-2000);
    simpanQ(); chip(); jadual();
  }
  function tahapAI() { try { var t = window.AIAdaptif && window.AIAdaptif.tahap(); return t && t.ready ? t.tier : ""; } catch (e) { return ""; } }
  function jadual() { if (!timer) timer = setTimeout(function () { timer = null; hantarSekarang(); }, 4000); }
  function hantarSekarang() {
    if (!C.url || !Q.length || navigator.onLine === false) { chip(); return; }
    var rows = Q.splice(0, 100); simpanQ();
    try {
      fetch(C.url, { method: "POST", mode: "no-cors", keepalive: true, headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ rows: rows }) })
        .then(function () { chip(); if (Q.length) jadual(); })
        .catch(function () { Q = rows.concat(Q); simpanQ(); chip(); });
    } catch (e) { Q = rows.concat(Q); simpanQ(); chip(); }
  }
  addEventListener("online", hantarSekarang);
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") hantarSekarang(); });
  setInterval(hantarSekarang, 15000);

  /* ---------- sambung automatik ke AIAdaptif ---------- */
  function sambungAI() {
    var A = window.AIAdaptif; if (!A || A.__rekod) return; A.__rekod = true;
    var asalKuiz = A.kuiz, asalRekod = A.rekod;
    A.kuiz = function (sel, cfg) {
      cfg = cfg || {}; var t0 = Date.now(), ab = cfg.apabilaBetul, as = cfg.apabilaSelesai;
      var salin = {}; for (var k in cfg) salin[k] = cfg[k];
      salin.apabilaBetul = function (q, pertama) {
        hantar({ fasa: "kuiz", item: q.id, soalan: q.t, jawapan: q.a, betul: !!pertama, aras: q.lvl, masa_s: (Date.now() - t0) / 1000, catatan: q.c ? "konsep: " + q.c : "" });
        t0 = Date.now(); try { return ab && ab(q, pertama); } catch (e) {}
      };
      salin.apabilaSelesai = function (r) {
        var m = r && r.jumlah != null ? r.betul + "/" + r.jumlah : "";
        hantar({ fasa: "kuiz_tamat", item: "markah", jawapan: m, tahap_ai: r && r.tahap, catatan: "markah cubaan pertama" });
        try { return as && as(r); } catch (e) {}
      };
      return asalKuiz.call(A, sel, salin);
    };
    A.rekod = function (r) {
      var out = asalRekod.apply(A, arguments);
      try { hantar({ fasa: "aktiviti", item: (r && r.concept) || "", betul: r && r.ok, petunjuk: r && r.hints, masa_s: r && r.secs, catatan: "AIAdaptif.rekod" }); } catch (e) {}
      return out;
    };
  }
  sambungAI();

  function mula() {
    if (siap) return; siap = true; css(); sambungAI(); chip();
    if (C.minta && !murid.kod) tetingkap(false);
    hantarSekarang();
  }

  window.RekodSheet = {
    sediakan: function (o) {
      o = o || {}; for (var k in o) if (o[k] != null) C[k] = o[k];
      var simpan = get(KC, {}); if (!C.url && simpan.url) C.url = simpan.url;
      sambungAI();
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mula); else mula();
    },
    hantar: hantar,
    hantarSekarang: hantarSekarang,
    murid: function () { return murid.kod; },
    tukarMurid: function () { tetingkap(true); },
    tetapkanUrl: function (u) { C.url = u || ""; var s = get(KC, {}); s.url = C.url; put(KC, s); chip(); hantarSekarang(); },
    menunggu: function () { return Q.length; }
  };
})();
