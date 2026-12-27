/**
 * DidikARealiti AI · penerima rekod prestasi murid (Google Apps Script)
 * © 2026 FTSM, Universiti Kebangsaan Malaysia · CC BY-NC-SA 4.0
 *
 * Cara pasang (sekali sahaja, kira-kira 5 minit):
 *  1. Dalam Google Sheet anda: Extensions → Apps Script. Padam kod contoh, tampal semua kod ini, klik Save (ikon disket).
 *  2. Deploy → New deployment → ikon gear → Web app.
 *       Execute as: Me      Who has access: Anyone
 *     Klik Deploy → Authorize access → pilih akaun anda → Advanced → Go to … (unsafe) → Allow.
 *  3. Salin pautan Web app (berakhir dengan /exec) dan masukkan dalam aplikasi: RekodSheet.sediakan({ url: "…" }).
 *  4. Uji: buka pautan /exec dalam pelayar. Mesej "Penerima rekod DidikARealiti aktif" sepatutnya keluar.
 *
 * Jika kod ini diubah selepas deploy: Deploy → Manage deployments → ikon pensel → Version: New version → Deploy.
 * Sheet anda kekal peribadi. Pautan /exec hanya boleh MENAMBAH baris, tidak boleh membaca data.
 */
var HEADERS = ['diterima', 'masa', 'aplikasi', 'kelas', 'kod_murid', 'sesi', 'fasa', 'item', 'soalan', 'jawapan', 'betul', 'aras', 'tahap_ai', 'petunjuk', 'masa_s', 'catatan'];

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var rows = (body.rows || []).slice(0, 500).map(function (r) {
      return HEADERS.map(function (h) {
        if (h === 'diterima') return new Date();
        var v = r[h];
        if (v === undefined || v === null) return '';
        if (typeof v === 'string' && /^[=+\-@]/.test(v)) v = "'" + v; // elak formula disuntik
        return v;
      });
    });
    if (rows.length) {
      var sh = dataSheet_();
      sh.getRange(sh.getLastRow() + 1, 1, rows.length, HEADERS.length).setValues(rows);
      autoRingkasan_();
    }
    return ContentService.createTextOutput('ok ' + rows.length);
  } catch (err) {
    return ContentService.createTextOutput('ralat: ' + err);
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return ContentService.createTextOutput('Penerima rekod DidikARealiti aktif. Data dihantar ke Google Sheet anda.');
}

/** Menu dalam Google Sheet: 📊 DidikARealiti */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('📊 DidikARealiti')
    .addItem('Kemas kini Ringkasan', 'binaRingkasan')
    .addItem('Tambah baris ujian', 'barisUjian')
    .addToUi();
}

function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }

function dataSheet_() {
  var ss = ss_(), sh = ss.getSheetByName('Data');
  if (sh && sh.getLastColumn() > 0) {
    var h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].join('|');
    if (h !== HEADERS.join('|')) { sh.setName('Data lama ' + Utilities.formatDate(new Date(), 'Asia/Kuala_Lumpur', 'yyyy-MM-dd HHmm')); sh = null; }
  }
  if (!sh) {
    sh = ss.insertSheet('Data', 0);
    sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold').setBackground('#e8eef7');
    sh.setFrozenRows(1);
  }
  return sh;
}

/** Bina semula Ringkasan secara automatik, paling kerap sekali setiap 2 minit. */
function autoRingkasan_() {
  var P = PropertiesService.getScriptProperties(), last = +(P.getProperty('ringkasan') || 0);
  if (Date.now() - last < 120000) return;
  P.setProperty('ringkasan', String(Date.now()));
  try { binaRingkasan(); } catch (e) {}
}

function barisUjian() {
  var sh = dataSheet_();
  sh.appendRow([new Date(), '', 'Ujian', '', 'UJI', 'uji', 'ujian_sambungan', '', '', '', '', '', '', '', '', 'baris ujian dari menu']);
  SpreadsheetApp.getActive().toast('Baris ujian ditambah dalam tab Data.');
}

/**
 * Tab "Ringkasan": satu baris bagi setiap murid bagi setiap aplikasi.
 * Tab "Soalan sukar": peratus betul bagi setiap soalan, paling sukar di atas.
 */
function binaRingkasan() {
  var sh = dataSheet_(), v = sh.getDataRange().getValues();
  var H = v.shift(), ix = {};
  H.forEach(function (h, i) { ix[h] = i; });
  var murid = {}, soalan = {};
  v.forEach(function (r) {
    var kod = r[ix.kod_murid], app = r[ix.aplikasi], f = r[ix.fasa], b = r[ix.betul];
    if (!kod || kod === '-' || kod === 'UJI' || f === 'ujian_sambungan') return;
    var key = app + '|' + kod;
    var m = murid[key] || (murid[key] = { app: app, kelas: r[ix.kelas], kod: kod, n: 0, ok: 0, masa: [], tahap: '', markah: '', akhir: '', sesi: {} });
    m.sesi[r[ix.sesi]] = 1;
    if (r[ix.masa]) m.akhir = r[ix.masa];
    if (r[ix.tahap_ai]) m.tahap = r[ix.tahap_ai];
    if (f === 'kuiz_tamat') m.markah = r[ix.jawapan];
    if (b === 1 || b === 0 || b === '1' || b === '0') {
      m.n++; if (b == 1) m.ok++;
      if (r[ix.masa_s] !== '' && !isNaN(+r[ix.masa_s])) m.masa.push(+r[ix.masa_s]);
      var item = r[ix.item] || r[ix.soalan];
      if (item) {
        var sk = app + '|' + f + '|' + item;
        var s = soalan[sk] || (soalan[sk] = { app: app, fasa: f, item: item, soalan: r[ix.soalan], aras: r[ix.aras], n: 0, ok: 0, murid: {} });
        s.n++; if (b == 1) s.ok++; s.murid[kod] = 1; if (r[ix.soalan]) s.soalan = r[ix.soalan];
      }
    }
  });
  var avg = function (a) { return a.length ? Math.round(a.reduce(function (x, y) { return x + y; }, 0) / a.length * 10) / 10 : ''; };
  var pct = function (a, n) { return n ? Math.round(a / n * 100) : ''; };
  var rows1 = Object.keys(murid).sort().map(function (k) {
    var m = murid[k];
    return [m.app, m.kelas, m.kod, Object.keys(m.sesi).length, m.n, m.ok, pct(m.ok, m.n), m.markah, m.tahap, avg(m.masa), m.akhir];
  });
  tulis_('Ringkasan', ['aplikasi', 'kelas', 'kod_murid', 'bil_sesi', 'jawapan', 'betul', 'peratus_betul', 'markah_kuiz_terakhir', 'tahap_ai_terakhir', 'purata_masa_s', 'aktiviti_terakhir'], rows1, 6);
  var rows2 = Object.keys(soalan).map(function (k) {
    var s = soalan[k];
    return [s.app, s.fasa, s.item, s.soalan, s.aras, Object.keys(s.murid).length, s.n, s.ok, pct(s.ok, s.n)];
  }).sort(function (a, b) { return (a[8] === '' ? 999 : a[8]) - (b[8] === '' ? 999 : b[8]); });
  tulis_('Soalan sukar', ['aplikasi', 'fasa', 'item', 'soalan', 'aras', 'bil_murid', 'dijawab', 'betul', 'peratus_betul'], rows2, 9);
}

function tulis_(nama, head, rows, pctCol) {
  var ss = ss_(), sh = ss.getSheetByName(nama);
  if (sh) sh.clear(); else sh = ss.insertSheet(nama);
  sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#e8eef7');
  sh.setFrozenRows(1);
  if (rows.length) {
    sh.getRange(2, 1, rows.length, head.length).setValues(rows);
    // warna peratus: merah di bawah 50, kuning 50 hingga 79, hijau 80 ke atas
    var r = sh.getRange(2, pctCol, rows.length, 1);
    sh.setConditionalFormatRules([
      SpreadsheetApp.newConditionalFormatRule().whenNumberLessThan(50).setBackground('#f8d7da').setRanges([r]).build(),
      SpreadsheetApp.newConditionalFormatRule().whenNumberBetween(50, 79).setBackground('#fff3cd').setRanges([r]).build(),
      SpreadsheetApp.newConditionalFormatRule().whenNumberGreaterThanOrEqualTo(80).setBackground('#d4edda').setRanges([r]).build()
    ]);
  }
  sh.getRange(1, head.length + 2).setValue('Dikemas kini: ' + Utilities.formatDate(new Date(), 'Asia/Kuala_Lumpur', 'd MMM yyyy, h:mm a'));
}
