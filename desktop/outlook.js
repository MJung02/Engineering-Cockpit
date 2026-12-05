// Brücke zum klassischen Outlook für Windows (COM über PowerShell).
// Eingaben gehen als Base64-JSON über eine Umgebungsvariable – nie als Teil des Skripttexts (keine Befehls-Einschleusung).
// Das Cockpit schickt nie selbst Mails: Entwürfe und Termine öffnen sich in Outlook, die Person prüft und sendet.
'use strict';
const { execFile } = require('child_process');

const KOPF = `
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$in = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:EC_IN)) | ConvertFrom-Json
function Ausgabe($o) { $o | ConvertTo-Json -Depth 5 -Compress }
try { $ol = New-Object -ComObject Outlook.Application } catch { Ausgabe @{ fehler = 'Outlook (klassisch) ist auf diesem PC nicht verfügbar.' }; exit }
`;

const SKRIPTE = {
  status: `Ausgabe @{ ok = $true; version = $ol.Version; konto = $ol.Session.CurrentUser.Name }`,
  termine: `
$cal = $ol.GetNamespace('MAPI').GetDefaultFolder(9)
$it = $cal.Items; $it.IncludeRecurrences = $true; $it.Sort('[Start]')
$von = ([datetime]$in.von).ToString('g'); $bis = ([datetime]$in.bis).ToString('g')
$f = $it.Restrict("[Start] >= '$von' AND [Start] < '$bis'")
$out = @(); $n = 0
foreach ($x in $f) { $n++; if ($n -gt 400) { break }
  $out += @{ start = $x.Start.ToString('s'); ende = $x.End.ToString('s'); titel = [string]$x.Subject; ort = [string]$x.Location; ganztags = [bool]$x.AllDayEvent; frei = ($x.BusyStatus -eq 0); kategorien = [string]$x.Categories } }
Ausgabe @{ ok = $true; termine = $out }`,
  termin: `
$a = $ol.CreateItem(1)
$a.Subject = [string]$in.titel; $a.Start = [datetime]$in.start; $a.End = [datetime]$in.ende
if ($in.ort) { $a.Location = [string]$in.ort }
if ($in.text) { $a.Body = [string]$in.text }
if ($in.kategorie) { $a.Categories = [string]$in.kategorie }
if ($in.anzeigen) { $a.Display($false); Ausgabe @{ ok = $true; angezeigt = $true } } else { $a.Save(); Ausgabe @{ ok = $true; id = $a.EntryID } }`,
  // Abwesenheiten: Termine mit „Abwesend“ (BusyStatus 3) oder ganztägig mit passendem Titel (nur lesen)
  abwesenheiten: `
$cal = $ol.GetNamespace('MAPI').GetDefaultFolder(9)
$it = $cal.Items; $it.IncludeRecurrences = $true; $it.Sort('[Start]')
$von = ([datetime]$in.von).ToString('g'); $bis = ([datetime]$in.bis).ToString('g')
$f = $it.Restrict("[Start] >= '$von' AND [Start] < '$bis'")
$re = '(?i)urlaub|abwesen|vacation|holiday|ooo|out of office|krank|sick|schulung|seminar|training|dienstreise|geschäftsreise|business trip|gleit|zeitausgleich|elternzeit'
$out = @(); $n = 0
foreach ($x in $f) { $n++; if ($n -gt 3000) { break }
  $t = [string]$x.Subject
  if (($x.BusyStatus -eq 3) -or ($x.AllDayEvent -and ($t -match $re))) {
    $out += @{ start = $x.Start.ToString('s'); ende = $x.End.ToString('s'); titel = $t; ganztags = [bool]$x.AllDayEvent; abwesend = ($x.BusyStatus -eq 3) } } }
Ausgabe @{ ok = $true; termine = $out }`,
  // ungelesene Mails im Posteingang (nur lesen; nichts wird als gelesen markiert)
  mails: `
$ns = $ol.GetNamespace('MAPI'); $box = $ns.GetDefaultFolder(6)
$seit = (Get-Date).AddDays(-[int]$in.tage).ToString('g')
$f = $box.Items.Restrict("[Unread] = true AND [ReceivedTime] >= '$seit'"); $f.Sort('[ReceivedTime]', $true)
$out = @(); $n = 0
foreach ($x in $f) { if ($x.Class -ne 43) { continue }; $n++; if ($n -gt [int]$in.max) { break }
  $adr = [string]$x.SenderEmailAddress
  if ($x.SenderEmailType -eq 'EX') { try { $adr = [string]$x.Sender.GetExchangeUser().PrimarySmtpAddress } catch {} }
  $txt = [string]$x.Body; if ($txt.Length -gt 6000) { $txt = $txt.Substring(0, 6000) }
  $out += @{ id = [string]$x.EntryID; von = [string]$x.SenderName; adresse = $adr; betreff = [string]$x.Subject; text = $txt;
             zeit = $x.ReceivedTime.ToString('s'); an = [string]$x.To; cc = [string]$x.CC; klasse = [string]$x.MessageClass } }
Ausgabe @{ ok = $true; mails = $out }`,
  // Antwort auf die Originalmail öffnen, Entwurfstext oben; senden nur die Person selbst
  antworten: `
$m = $ol.GetNamespace('MAPI').GetItemFromID([string]$in.id)
$r = if ($in.alle) { $m.ReplyAll() } else { $m.Reply() }
$h = [string]$r.HTMLBody; $i = $h.IndexOf('<body', [StringComparison]::OrdinalIgnoreCase)
if ($i -ge 0) { $j = $h.IndexOf('>', $i); $h = $h.Insert($j + 1, [string]$in.html) } else { $h = [string]$in.html + $h }
$r.HTMLBody = $h
$r.Display($false)
Ausgabe @{ ok = $true }`,
  mail: `
$m = $ol.CreateItem(0)
if ($in.an) { $m.To = [string]$in.an }
$m.Subject = [string]$in.betreff; $m.Body = [string]$in.text
$m.Display($false)
Ausgabe @{ ok = $true }`
};

function rufe(aktion, daten) {
  return new Promise(resolve => {
    if (process.platform !== 'win32') return resolve({ fehler: 'Outlook-Anbindung gibt es nur unter Windows.' });
    const env = Object.assign({}, process.env, { EC_IN: Buffer.from(JSON.stringify(daten || {}), 'utf8').toString('base64') });
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', KOPF + SKRIPTE[aktion]],
      { env, windowsHide: true, timeout: 30000, maxBuffer: 8 * 1024 * 1024 }, (err, stdout) => {
        if (err && !stdout) return resolve({ fehler: 'Outlook hat nicht geantwortet: ' + String(err.message || err).slice(0, 200) });
        try { resolve(JSON.parse(String(stdout).trim() || '{}')); } catch (e) { resolve({ fehler: 'Unerwartete Antwort von Outlook.' }); }
      });
  });
}

// Eingaben prüfen, bevor sie zu Outlook gehen
const iso = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?)?$/.test(v);
const txt = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
// Entwurfstext als HTML-Absatz (maskiert), damit er über dem zitierten Original steht
const htmlAbsatz = t => '<div style="font-family:Calibri,Arial,sans-serif;font-size:11pt">' +
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\r?\n/g, '<br>') + '</div><br>';
// Outlook-Termine → [{ von, bis, titel }] (ganztägig: Ende ist exklusiv)
function abwListe(r) {
  if (!r || r.fehler) return r || { fehler: 'Outlook antwortet nicht.' };
  const L = Array.isArray(r.termine) ? r.termine : (r.termine ? [r.termine] : []);
  const tag = (v, minus) => { const d = new Date(v.slice(0, 10) + 'T12:00:00'); if (minus) d.setDate(d.getDate() - 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  return { ok: true, abwesenheiten: L.filter(x => x && x.start).map(x => { const von = tag(x.start), bis = x.ganztags ? tag(x.ende, true) : tag(x.ende); return { von, bis: bis < von ? von : bis, titel: String(x.titel || 'Abwesend').slice(0, 120) }; }) };
}

module.exports = {
  status: () => rufe('status'),
  termine: a => (iso(a && a.von) && iso(a && a.bis) ? rufe('termine', { von: a.von, bis: a.bis }) : Promise.resolve({ fehler: 'Zeitraum ungültig.' })),
  termin: a => (a && iso(a.start) && iso(a.ende) && txt(a.titel, 250)
    ? rufe('termin', { titel: txt(a.titel, 250), start: a.start, ende: a.ende, ort: txt(a.ort, 250), text: txt(a.text, 20000), kategorie: txt(a.kategorie, 100), anzeigen: !!a.anzeigen })
    : Promise.resolve({ fehler: 'Termin unvollständig (Titel, Beginn, Ende).' })),
  abwesenheiten: a => (iso(a && a.von) && iso(a && a.bis) ? rufe('abwesenheiten', { von: a.von, bis: a.bis }).then(abwListe) : Promise.resolve({ fehler: 'Zeitraum ungültig.' })),
  mails: a => rufe('mails', { tage: Math.min(30, Math.max(1, +(a && a.tage) || 7)), max: Math.min(50, Math.max(1, +(a && a.max) || 25)) }),
  antworten: a => (a && typeof a.id === 'string' && /^[0-9A-Fa-f]{20,600}$/.test(a.id)
    ? rufe('antworten', { id: a.id, alle: !!a.alle, html: htmlAbsatz(txt(a.text, 50000)) })
    : Promise.resolve({ fehler: 'Mail nicht gefunden.' })),
  mail: a => rufe('mail', { an: txt(a && a.an, 1000), betreff: txt(a && a.betreff, 500), text: txt(a && a.text, 100000) })
};
