# Ray D Notes

App per note, liste, disegni a mano libera, dettatura vocale, promemoria e note protette da PIN in tema nero con accenti ciano e pesca.

## Generare l'APK Android con GitHub Actions

Il progetto include la configurazione **Capacitor** (`capacitor.config.json`), l'icona vettoriale dedicata (`public/app-icon.svg`) e il workflow automatico **GitHub Actions** (`.github/workflows/build-apk.yml`).

### Come ottenere l'APK

1. Esporta o carica questo repository su **GitHub** (branch `main` o `master`).
2. Apri la scheda **Actions** del repository su GitHub: il workflow **Build Android APK** genera automaticamente le icone Android e compila l'APK ad ogni push (puoi anche avviarlo manualmente con **Run workflow**).
3. Al termine della build, scarica **`ray-d-notes-android-apk`** dalla sezione **Artifacts** (contiene `ray-d-notes-debug.apk`, pronto da installare su Android).

> Suggerimento: creando un tag di versione (es. `v1.0.0`), GitHub pubblicherà automaticamente una **Release** con `ray-d-notes-debug.apk` allegato.

## Pubblicare la versione Web su GitHub Pages

Il workflow **Deploy Web App (GitHub Pages)** (`.github/workflows/deploy-web.yml`) compila e pubblica automaticamente la versione web ad ogni push su `main`/`master` (o tramite **Run workflow**).

### Prima attivazione su GitHub

1. Apri **Settings → Pages** nel repository su GitHub.
2. In **Build and deployment → Source**, seleziona **GitHub Actions**.
3. Al termine dell'esecuzione del workflow, la versione web sarà disponibile all'indirizzo indicato nel job **Deploy to GitHub Pages** (e come pacchetto statico scaricabile `ray-d-notes-web-dist` negli Artifacts).
