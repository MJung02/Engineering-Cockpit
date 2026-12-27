"""Prüft, ob jedes Zustandsfeld der App entweder gespeichert (sync.js) oder bewusst nur Anzeige ist.

Aufruf: python entwurf/real/check_sync.py   (Exit 1, wenn ein neues Feld weder noch ist)
Neues Feld mit echten Daten -> in sync.js eintragen (SHARED_MAPS / SHARED_LISTS / PREFS).
Neues Feld, das nur die Anzeige steuert (offen/zu, Meldung, Auswahl) -> unten in NUR_ANZEIGE eintragen.
Verifikationslinien im V-Modell (verBy, je Projekt eine Liste von Paaren pruefung/gegen/status/datum/notiz) stehen in SHARED_MAPS; verMode (Modus an) und vbOpen (Ebene aufgeklappt) sind nur Anzeige.
Felder INNERHALB eines Projektobjekts (uprojs) sind mit uprojs gespeichert. Beispiel „art“ (Firma oder privat, 14.12.2026): Der Server legt es beim
ersten Speichern fest und ignoriert spätere Änderungen aus der Synchronisierung; Umwandeln geht nur über /api/v1/projekte/<pk>/in-firma-umwandeln.
Die Wahl im Assistenten steckt in newP.art (Anzeige), die Anzeige in den Einstellungen in artSt (reset.js, nicht gespeichert).
Beispiel „stundensatz“ (€ je Stunde, optional, 15.12.2026): liegt im Projektobjekt (uprojs) und wird mit ihm gespeichert; die Eingabe in den
Projekteinstellungen (rateDr, Text im Feld) ist nur Anzeige. Ändern dürfen Projektleitung und Planungsberechtigte (der Server prüft das über die Projektplan-Regel).
"""
import io, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
s = io.open(os.path.join(ROOT, 'Main.dc.html'), encoding='utf-8').read()
sy = io.open(os.path.join(ROOT, 'real', 'sync.js'), encoding='utf-8').read()
synced = set()
for name in ('SHARED_MAPS', 'SHARED_LISTS', 'ITEM_LISTS', 'PREFS'):
    m = re.search(name + r" = \[(.*?)\];", sy, re.S)
    synced |= set(re.findall(r"'([A-Za-z0-9_]+)'", m.group(1)))
synced |= {'uprojs', 'ecMsgs', 'erst'}
keys = {}
for m in re.finditer(r"setState\(\{", s):
    i = m.end(); depth = 1; j = i
    while depth and j < len(s):
        c = s[j]
        if c in '{([':
            depth += 1
        elif c in '})]':
            depth -= 1
        elif c in '\'"`':
            q = c; j += 1
            while j < len(s) and s[j] != q:
                if s[j] == '\\':
                    j += 1
                j += 1
        j += 1
    body = ',' + s[i:j - 1]
    d = 0; k = 0
    while k < len(body):
        c = body[k]
        if c in '{([':
            d += 1
        elif c in '})]':
            d -= 1
        elif c in '\'"`':
            q = c; k += 1
            while k < len(body) and body[k] != q:
                if body[k] == '\\':
                    k += 1
                k += 1
        elif d == 0 and c == ',':
            mm = re.match(r",\s*([A-Za-z_][A-Za-z0-9_]*)\s*:", body[k:])
            if mm:
                keys[mm.group(1)] = keys.get(mm.group(1), 0) + 1
        k += 1

# Felder, die nur die Anzeige steuern oder zu Beispielprojekten gehören (Stand 19.11.2026)
NUR_ANZEIGE = set("""
    fltOpen
    apMsg apBusy serOpen serF kiBusy kiErr rkSug rkErr scMsg scPick scNew scLen scZiel scDaily scEnd scDod scDodNew scDor scDorNew vtSel verMode vbOpen upArb arbKorr arbKorrTxt msel scOpen scTk scAk gLink pnZoom vmxOpen scTie vxMsg vxTie wfMsg wfTie wfErg lsTie kbTie vtF vtMsg olRev apiKeys apiName apiRecht apiNeu apiMsg apiCopied
    acs pAdd pMehr pNewAk pNewTk ktoPw ktoLinks prfSkNew artSt
    aAnswered aForm aMsg aSent aStep aTeams aThemeSel absFrom absKind absLast absMsg absTo accept adMsg adview akAmt akBeleg akD akH akKind akMsg
    akSup akSupQ akTyp akView akWho akv akvDraft akvEd akvMsg  akvView ampel anfOpen arbCfg arbTab asRole audF blMsg blOn blane boardMsg
    relMsg relNeu relOpen briefEdit briefF briefMsg cal calMove calMsg calOff calPick cfm chat chatIn chatMode chatOpen chkNew ckPlanOpen cmpErr cmpOpen crMsg crNew dOptOpen
    dashMsg dayMsg daySel daySel2 delAsk depOpen descEdit drIdx drMsg drSlot drState drVar dragOver dueWhy dyKi editDash erF erMsg erOpenP erTileEdit
    erVia exAll exQ expOpen expanded fSort fbBusy fbF fbMine fbMineLoading fbMsg fbN fbOpen fbSim fbTab filter goal goal5 highlight iblOpen igMsg impDone impLast impMap impMsg impOff impProj
    impRaw inFilter inMsg inOpen inSel inTab invBusy invEm invNote invOpt invRes invSrv invSrvAll invF invLink invMsg invOpen invites kb kbAdd kbCols kbMsg kbOk   kmIdx kmMsg kmState ko koEf
    koErr koMsg koOut koRisk koUsN koUsR koUsZ lane layOpen lblEdit lblNew llAll llDis llOpenP lnkOpen lnkQ lnkType lpaApi lpaAuto lpaItems mbrEdit
    mbrInv mbrLink mbrMsg mbrMsgPk mbrPct mbrQ mbrRole mbrWho meetDay moArt moBooked moChecks moDring moMsg moMsgOk moPhoto moScreen moSel moTimer
    mood mtF mtMsg mtSel mvMsg mvfOpen mxF mxMsg nDelAsk navOpen newP nkKind nkName nkWho nt ntText ntWho ntfF ntfOpen nwQ oplF order orgHist orgMove
    orgOf orgSel ovEdit pInv pInvF pInvMsg pInvMsgK pInvOpen pMsg pSub  pTabMeOpen  panel panelMax panelMsg plan5 planF pnAmpel pnAs
    pnExp pnGWin pnMsg pplOpen pplQ pptBusy pptMsg pptOpen pptSel pptTpl profMsg proj propOpen pstEd ptab pthemeOv q qa qaDue qaText qaWho rAuto rCfg
    rFilter rMsg raci raciT rb rcMsg rem reqTxt retroAdd retroMsg retroT retroWho retroX rev rview s5 screen setMsg setSub sp5Msg stEd sview sx
    sy tabMore tdKi tdPlan tdSel team tl3 tmEd tmMsg tmSk tpH tpKi tpMsg tpSel tpW tpZoom tplMgr trMsg trNew trOpen trashOpen txt upAddK upCoA upCoT
    upDur upMsD upMsE upMsN upPar upRk upRq upSel upTab upView v2Keys v2Msg v2Paste v2Raw vtBy vtSet wEd wKi wLastTask wMsg wSide waitAsk waitDraft
    waitEdit wcat weekMsg wkSel  wnOpen wordBusy wordKind wordMsg wordOpen wtag zt ztOpen
""".split())
# Spirale (15.12.2026): nur Anzeige – gewählte Runde und Schritt (spSel), Erklärung (spHelp, merkt sich der Browser), Dialog „Nächste Runde“ (spDlg), Eingaben (spIn), Meldung (spMsg).
# Die Daten selbst (ziele, risiken, pos, done, review, von an den Runden-Knoten) liegen im Baum des Projekts und werden mit uprojs gespeichert.
NUR_ANZEIGE |= set("spSel spHelp spDlg spIn spMsg".split())
# Stundensatz (15.12.2026): nur die Eingabe im Feld (Text, kann halb getippt sein); der Wert selbst steht in uprojs[].stundensatz.
NUR_ANZEIGE |= set("rateDr pfAmp".split())  # pfAmp: Ampel-Filter im Portfolio (Ansicht); Sortierung und Gruppierung (pfSort, pfGrp) werden je Person gemerkt
# Startfragen: sf = Stand des Fragebogens (Schritt, Entwurf der Antworten), ecLoaded = Server-Stand ist geladen. Gespeichert werden ecProfil, ecNeu, ecUi (PREFS in sync.js).
NUR_ANZEIGE |= set("sf ecLoaded firmaVorgabe".split())  # firmaVorgabe: Standard-Oberfläche der Firma, kommt vom Server (GET firma/oberflaeche); gemerkt wird nur ecFirma (Hinweis gesehen, PREFS)
NUR_ANZEIGE |= set("pushHier".split())
NUR_ANZEIGE |= set("cfNeu cfTyp cfDel cfOptDr cfDr".split())
NUR_ANZEIGE |= set("abgl".split())  # Vorschlag des Kapazitätsabgleichs; gespeichert werden nur die neuen Termine und dueFix  # Eigene Felder: Eingaben in Arbeit, gespeichert werden cf und cfBy  # Push auf diesem Gerät: kommt vom Browser (pushManager.getSubscription), gilt je Gerät, nicht je Person
# Schichtbetrieb (23.12.2026, Kanban): Übergaben (uebergaben) sind eine Liste mit einzeln gespeicherten Einträgen (ITEM_LISTS, Server prüft Schreibrecht in regeln.py),
# der Gelesen-Stand je Person (uebLes) steht in PREFS, die Schichtzeiten (schichten) liegen im Projektobjekt (uprojs), die Zeitstempel (ev, stAt) an den Aufgaben.
# Nur Anzeige: shPk (Projekt), shTab (Reiter), shMsg/shOk (Meldung), shAll, shOpen, shAsk, shNote, shChk, shSt (Störungsformular), shSeit (Zeitraum), shUe (Entwurf der Übergabe), shV (aufgeklappter Eintrag im Verlauf).
NUR_ANZEIGE |= set("shPk shTab shMsg shOk shAll shOpen shAsk shNote shChk shSt shSeit shUe shV".split())
# Anforderungen und Testfaelle (23.12.2026): anf und tf sind Listen mit einzeln gespeicherten Eintraegen (ITEM_LISTS, Server prueft Schreibrecht und vergibt die endgueltige
# Nummer in server/anforderungen.py), anfNr (Zaehler je Projekt) schreibt nur der Server (SHARED_MAPS, Client liest). anfNrL ist ein lokaler Zaehler fuer die vorlaeufige Nummer.
# Nur Anzeige: anfV (Ansicht), anfF/tfF (Filter), anfQ (Suche), anfNew/tfNew (Schnelleingabe), anfMsg (Meldung), anfExp/anfImp/anfImpOpen (Export und Import), anfDr (Entwurf im Feld), anfPick/anfNewTf/anfNewTk (Auswahl), anfDel (Loeschabfrage).
NUR_ANZEIGE |= set("anfV anfF tfF anfQ anfNew tfNew anfMsg anfExp anfImp anfImpOpen anfDr anfPick anfNewTf anfNewTk anfDel anfNrL".split())
# WIP-Ausnahme und Pause mit Schnellgrund (23.12.2026): Die Ausnahme (wipAusnahme { von, at, grund }) und der Pausengrund (wait) stehen an der Aufgabe bzw. in wait (schon gespeichert).
# Nur Anzeige: shWipAsk (Karte mit offener Nachfrage), shWipTxt (getippte Begründung je Aufgabe), shPause / shPauseOwn (offene Auswahl), shPauseTxt (eigener Grund); im Board wipAsk (Nachfrage nach dem Ziehen) und wipTxt.
NUR_ANZEIGE |= set("shWipAsk shWipTxt shPause shPauseOwn shPauseTxt wipAsk wipTxt".split())
neu = sorted(k for k in keys if k not in synced and k not in NUR_ANZEIGE)
if neu:
    print('Nicht gespeichert und nicht als Anzeige markiert:', ', '.join(neu))
    sys.exit(1)
print('ok:', len(keys), 'Zustandsfelder, alle eingeordnet')
