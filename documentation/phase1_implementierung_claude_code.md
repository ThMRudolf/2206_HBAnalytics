# Phase 1: Video-Tagging-Tool für Handballanalyse — Implementierungsauftrag

## Kontext für Claude Code

Es sollen Handballspiele analysiert werden, die mit einer ballfolgenden Kamera an der
Seitenmitte aufgezeichnet wurden. Die Kamera zeigt zuverlässig ballnahe Aktionen (Würfe,
Zweikämpfe, Torhüterverhalten, Ballverluste), erfasst aber keine vollständige
Mannschaftsperspektive. Phase 1 beschränkt sich deshalb bewusst auf ballnahe Ereignisse,
die ohne Tracking-Daten oder Kalibrierung auswertbar sind.

Ziel dieser Phase: ein Tool, mit dem ein Analyst Videos ansieht und Ereignisse manuell
taggt. Kein automatisches Video-Tracking, keine Objekterkennung, kein xG-Modell in
dieser Phase — nur die Dateneingabe- und Erfassungsgrundlage dafür.

## Zielsetzung

Ein lokal lauffähiges Tool, mit dem ein Nutzer:
1. ein Handballvideo lädt und abspielt,
2. während der Wiedergabe Ereignisse per Tastenkürzel oder Klick markiert,
3. zu jedem Ereignis strukturierte Zusatzinformationen einträgt,
4. die getaggten Daten als strukturierte Datei (CSV oder JSON) exportiert.

## Funktionaler Umfang (Phase 1)

### 1. Video-Player
- Lokales Videofile laden (mp4).
- Abspielen, pausieren, Zeitlupe (0.25x / 0.5x), Frame-für-Frame vor/zurück.
- Aktuellen Timestamp permanent sichtbar anzeigen (mm:ss.ms).
- Tastenkürzel für Play/Pause (Leertaste) und Frame-Schritt (Pfeiltasten).

### 2. Ereigniskategorien (Tagging-Schema)

Vier Ereignistypen gemäß Phase-1-Plan. Jeder Typ hat eigene Pflichtfelder.

**a) Wurf / Abschluss**
- timestamp
- werfer (Freitext oder Spielernummer)
- team (heim/gast)
- wurfzone (Auswahl: Rückraum links / Rückraum Mitte / Rückraum rechts / Außen links /
  Außen rechts / Kreis / Gegenstoß / Siebenmeter)
- ergebnis (Tor / Torwart-Parade / Block / Fehlwurf / Pfosten)
- vorherige_pass_anzahl (optional, ganze Zahl, aus Phase 2 vorbereitet aber in Phase 1
  einfach als freies Zahlenfeld)

**b) Eins-gegen-eins-Duell**
- timestamp
- angreifer, verteidiger (Freitext/Nummer)
- team_angreifer
- ergebnis (Vorteil Angreifer / Vorteil Verteidiger / Foul / unentschieden)
- körperseite (links/rechts, optional)

**c) Torhüterverhalten**
- timestamp
- torwart (Freitext/Nummer)
- team
- bezug_wurfzone (Verknüpfung zur Wurfzone, falls im gleichen Ereignis erfasst)
- reaktion (gehalten / abgewehrt / durchgelassen / keine Reaktion nötig)

**d) Ballverlust / Balleroberung**
- timestamp
- team
- spieler (optional)
- ursache (technischer Fehler / Stürmerfoul / Abwehraktion / Passfehler / Sonstiges)
- richtung (Ballverlust / Balleroberung)

### 3. Eingabemaske
- Bei jedem Tastenkürzel (siehe unten) öffnet sich ein kompaktes Formular für den
  jeweiligen Ereignistyp, vorausgefüllt mit dem aktuellen Timestamp.
- Formular soll schnell mit Tastatur bedienbar sein (Tab zwischen Feldern, Enter zum
  Speichern), da der Analyst während der Videowiedergabe taggt.
- Empfohlene Tastenkürzel (frei änderbar, aber im Code als Konstanten definieren):
  - `W` = neuer Wurf
  - `D` = neues Duell
  - `T` = Torhüteraktion
  - `B` = Ballverlust/-eroberung

### 4. Ereignisliste
- Tabellarische Übersicht aller bereits erfassten Ereignisse in der laufenden Sitzung,
  sortiert nach Timestamp.
- Klick auf einen Eintrag springt im Video zum entsprechenden Zeitpunkt.
- Einträge müssen editierbar und löschbar sein (Fehleingaben passieren beim Live-Tagging
  häufig).

### 5. Export
- Export der gesamten Sitzung als CSV, eine Zeile pro Ereignis, mit einer gemeinsamen
  Spaltenstruktur über alle vier Ereignistypen (leere Felder für nicht zutreffende
  Spalten).
- Zusätzlich Export als JSON (verschachtelt nach Ereignistyp), da das für spätere
  Auswertung mit Python/Pandas praktischer ist.
- Dateiname soll Spielbezeichnung und Datum enthalten (z. B. über ein Metadatenfeld beim
  Sitzungsstart: Heimteam, Gastteam, Datum).

### 6. Persistenz während der Sitzung
- Kein Backend, keine Datenbank nötig für Phase 1.
- Zwischenspeicherung im Browser (lokaler Zustand der Anwendung) reicht, solange die
  Sitzung läuft.
- Wichtig: regelmäßiger Auto-Export oder Warnhinweis vor Verlassen der Seite, damit bei
  einem Absturz nicht die gesamte Tagging-Arbeit verloren geht.

## Technische Vorgaben

- Umsetzung in **reinem HTML/CSS/JavaScript** (vanilla, kein Framework, kein
  Build-Tool). Das Tool muss als einzelne oder wenige Dateien lokal per Doppelklick
  bzw. `index.html` im Browser lauffähig sein, ohne npm-Installation oder Server.
- Keine Cloud-Abhängigkeit, keine externen APIs. Das Tool muss offline funktionieren,
  da Vereinsvideos in der Regel nicht auf fremde Server hochgeladen werden sollen.
- Video-Handling über das native `<video>`-Element, kein zusätzliches Streaming-Backend.
- Übersichtliches, aufgeräumtes UI: Videoplayer groß und zentral, Eingabemaske und
  Ereignisliste seitlich oder darunter, da der Analyst primär auf das Video schauen muss.

## Sprachanforderung: Spanisch

Alle Ein- und Ausgaben der Anwendung müssen auf **Spanisch** sein. Das betrifft:

- Sämtliche UI-Texte: Buttons, Feldbeschriftungen, Überschriften, Tooltips,
  Fehlermeldungen, Platzhaltertexte.
- Die Auswahloptionen der Ereigniskategorien und ihrer Unterkategorien
  (z. B. Wurfzonen, Ergebnisse, Ursachen), siehe Übersetzungstabelle unten.
- Die Spaltennamen im CSV-Export und die Schlüsselnamen (keys) im JSON-Export.
- Datums-/Zeitformate dürfen technisch neutral bleiben (mm:ss.ms), müssen aber mit
  spanischer Beschriftung versehen sein (z. B. "Tiempo:" statt "Zeit:").

Interne Variablen- und Funktionsnamen im Code selbst können auf Englisch bleiben
(Standard-Konvention für Programmcode), nur die für den Nutzer sichtbaren Texte und
die exportierten Datenfelder müssen Spanisch sein.

### Übersetzungstabelle für das Tagging-Schema

**Ereignistypen**
- Wurf / Abschluss → *Lanzamiento*
- Eins-gegen-eins-Duell → *Duelo 1 contra 1*
- Torhüterverhalten → *Actuación del portero*
- Ballverlust / Balleroberung → *Pérdida / Recuperación de balón*

**Felder — Lanzamiento**
- timestamp → *marca_tiempo*
- werfer → *lanzador*
- team → *equipo* (opciones: *local* / *visitante*)
- wurfzone → *zona_lanzamiento* (opciones: *extremo izquierdo del campo posterior* /
  *centro del campo posterior* / *extremo derecho del campo posterior* / *lateral
  izquierdo* / *lateral derecho* / *pivote* / *contraataque* / *séptimo metro*)
- ergebnis → *resultado* (opciones: *gol* / *parada del portero* / *bloqueo* /
  *lanzamiento fallado* / *poste*)
- vorherige_pass_anzahl → *numero_pases_previos*

**Felder — Duelo 1 contra 1**
- angreifer → *atacante*
- verteidiger → *defensor*
- team_angreifer → *equipo_atacante*
- ergebnis → *resultado* (opciones: *ventaja atacante* / *ventaja defensor* / *falta* /
  *empate*)
- körperseite → *lado_cuerpo* (opciones: *izquierdo* / *derecho*)

**Felder — Actuación del portero**
- torwart → *portero*
- team → *equipo*
- bezug_wurfzone → *zona_lanzamiento_relacionada*
- reaktion → *reaccion* (opciones: *parada* / *desviado* / *gol recibido* / *sin
  reacción necesaria*)

**Felder — Pérdida / Recuperación de balón**
- team → *equipo*
- spieler → *jugador*
- ursache → *causa* (opciones: *error técnico* / *falta de ataque* / *acción
  defensiva* / *pase fallado* / *otro*)
- richtung → *tipo* (opciones: *pérdida* / *recuperación*)

Diese Übersetzungstabelle ist verbindlich für Formularfelder, Auswahllisten und
Exportspalten, damit Codeimplementierung und spätere Datenauswertung konsistent
bleiben.

## Explizit nicht Teil von Phase 1

- Keine automatische Ballerkennung.
- Keine Positions- oder Tracking-Daten (Pixel- oder Feldkoordinaten).
- Kein xG-Modell und keine Berechnung daraus.
- Keine Mehrbenutzer-Funktion, keine Serverspeicherung, kein Login.
- Diese Punkte sind für spätere Phasen vorgesehen und sollen im Code auch nicht
  vorbereitet oder angedeutet werden, um den Umfang klein zu halten.

> **Nachtrag (Phase 2):** Positionsdaten und ein xT-Modell (Expected Threat) sind
> inzwischen umgesetzt: x/y-Klick-Erfassung im Tagger (`id_posesion`, `orden`, `x`,
> `y`) und die Auswertung in `analysis/xt/`. Siehe `sphinx/source/xt.rst`. Ein
> xG-Modell im engeren Sinn bleibt außerhalb des Umfangs (nur die Wurfquote pro
> Zelle als Baustein von xT).

## Akzeptanzkriterien

- Ein Video kann geladen, abgespielt und framegenau navigiert werden.
- Alle vier Ereignistypen lassen sich per Tastenkürzel erfassen, inklusive aller oben
  gelisteten Pflichtfelder.
- Die Ereignisliste zeigt alle Einträge korrekt sortiert, erlaubt Bearbeitung und Löschen.
- CSV- und JSON-Export erzeugen vollständige, korrekt formatierte Dateien mit allen
  erfassten Ereignissen.
- Das Tool läuft vollständig lokal, ohne Internetverbindung, nach dem ersten Laden.
- Alle sichtbaren UI-Texte und alle Export-Feldnamen sind auf Spanisch, gemäß der
  Übersetzungstabelle.

## Vorschlag für die Umsetzungsreihenfolge

1. Grundgerüst: Video-Player mit Ladefunktion und Zeitanzeige.
2. Eingabemaske für einen einzelnen Ereignistyp (z. B. Wurf) inklusive Tastenkürzel.
3. Ereignisliste mit Sprung-zu-Timestamp-Funktion.
4. Restliche drei Ereignistypen ergänzen.
5. Export-Funktionen (CSV, JSON).
6. Auto-Save/Warnhinweis vor Datenverlust.
