# Registro en directo: Offline-App für das iPad

Diese Fassung läuft ohne Claude als eigene Web-App. Nach dem ersten Laden funktioniert sie auch ohne Internet.

## Inhalt des Ordners

| Datei | Zweck |
|---|---|
| `index.html` | die App |
| `sw.js` | Offline-Cache (Service Worker) |
| `manifest.webmanifest` | Name, Icon, Querformat für den Home-Bildschirm |
| `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` | App-Icons |

Alle Dateien müssen zusammen im selben Ordner liegen.

## 1. Hochladen auf GitHub Pages

1. Auf github.com anmelden und ein neues Repository anlegen, z. B. `balonmano`. Es muss **Public** sein, denn GitHub Pages ist für private Repositories kostenpflichtig. Öffentlich ist nur der Code. Die Spieldaten bleiben auf dem iPad.
2. Im Repository auf „Add file“ → „Upload files“ gehen, alle sechs Dateien hineinziehen und dann „Commit changes“ wählen.
3. Unter Settings → Pages bei „Source“ den Eintrag „Deploy from a branch“ wählen, Branch `main`, Ordner `/ (root)`, dann „Save“.
4. Nach ein bis zwei Minuten steht oben die Adresse, z. B. `https://<benutzername>.github.io/balonmano/`.

Netlify geht genauso: den Ordner auf app.netlify.com/drop ziehen und die Seite im kostenlosen Konto behalten.

## 2. Auf dem iPad installieren

1. Die Adresse in **Safari** öffnen. Chrome auf dem iPad kann keine Offline-Web-Apps installieren.
2. Teilen → „Zum Home-Bildschirm“.
3. Die App einmal über das neue Icon starten, solange das iPad online ist. Dabei legt sie den Offline-Cache an.
4. Test: Flugmodus an, App schließen und wieder öffnen. Sie muss normal starten.

## 3. Speichern in den Ordner results

Der Button „Guardar“ (auf dem Erfassungsbildschirm oder unter „Partido“) öffnet auf dem iPad das Teilen-Menü mit zwei Dateien:

- `yyyymmdd_vs_<rival>.json`, die vollständige Sicherung, die sich unter „Partido“ wieder importieren lässt
- `yyyymmdd_vs_<rival>.csv`, alle Ereignisse als Tabelle

„In Dateien sichern“ wählen, dann einmalig den Ordner `results` anlegen (z. B. in iCloud Drive oder „Auf meinem iPad“) und dort speichern. Beim nächsten Mal schlägt iOS meist den zuletzt benutzten Ordner vor. Ein Ordner in Google Drive geht auch, wenn die Google-Drive-App unter „Orte“ in der Dateien-App aktiviert ist.

Ausgefüllt werden Datum und Rival im Reiter „Partido“. Danach richtet sich der Dateiname.

## Wichtig zu wissen

- **Daten liegen nur auf dem iPad,** und zwar in der Home-Bildschirm-App. Ein Safari-Tab mit derselben Adresse hat einen eigenen, getrennten Speicher. Nach jedem Spiel speichern.
- **Daten aus der Claude-Version** werden nicht automatisch übernommen. Dort „Copiar JSON“, als Datei sichern und hier mit „Importar copia JSON“ einlesen.
- **Updates:** Wenn ich die App ändere, ersetzt du `index.html` auf GitHub und erhöhst in `sw.js` die Zeile `const VERSION = 'hb-live-1.0'`, z. B. auf `1.1`. Das iPad holt die neue Fassung beim nächsten Start mit Internet und zeigt sie beim übernächsten Start.
- **Löschen der App** vom Home-Bildschirm löscht auch alle Spiele, die darin gespeichert sind.
