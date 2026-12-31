# Gestione Semplificata — Website Builder

Prodotto **standalone**: hub, editor visuale e API vivono su questo repository.  
Railway fa il deploy automatico da `main`.

- Repo: https://github.com/ristoword/gestione-website-builder.git  
- Runtime: https://gestione-website-builder-production.up.railway.app  
- Hub: https://gestione-website-builder-production.up.railway.app/website  
- Editor: https://gestione-website-builder-production.up.railway.app/builder  
- Health: https://gestione-website-builder-production.up.railway.app/api/website-builder/health  

**Non dipende da Gestione Semplificata per funzionare.**  
Puoi registrare un account locale e creare i siti. L’integrazione GS è opzionale (SSO).

## Come si apre

| Dove | URL |
|------|-----|
| Hub (entra qui) | `/website` |
| Editor | `/builder` |
| Accedi / Registrati | `/login` · `/register` |

Locale: `http://localhost:3000/website`  
Produzione: `https://gestione-website-builder-production.up.railway.app/website`

Dal menu di Gestione Semplificata la voce **Siti web** apre questo runtime (`WEBSITE_BUILDER_APP_URL`).

## Avvio senza Gestione Semplificata

```bat
copy .env.example .env
npm install
npm run build:ui
npm start
```

Apri `http://localhost:PORT/website` (Railway imposta `PORT`).  
Crea un account su `/register` e usa l’editor.

In produzione **non** impostare `WEBSITE_BUILDER_DEV_TENANT_ID`.

## Railway — deploy automatico

1. Su [Railway](https://railway.app) il servizio è collegato a questo repo GitHub (`ristoword/gestione-website-builder`), branch **`main`**.
2. Ogni `git push origin main` avvia un nuovo deploy (Nixpacks, `npm start`).
3. Health check: `GET /api/website-builder/health`.
4. Variabili minime:

| Variabile | Valore |
|-----------|--------|
| `PORT` | impostata da Railway |
| `NODE_ENV` | `production` |
| `WEBSITE_BUILDER_ENABLED` | `true` |
| `WEBSITE_BUILDER_APP_URL` | `https://gestione-website-builder-production.up.railway.app` |
| `SESSION_SECRET` | stringa lunga casuale |
| `WEBSITE_BUILDER_STANDALONE` | `true` (default) |

Opzionale SSO verso Gestione Semplificata (stesso segreto su GS e su Railway):

| Variabile | Valore |
|-----------|--------|
| `GESTIONE_SEMPLIFICATA_BASE_URL` | `https://gestionesemplificata.com` |
| `WEBSITE_BUILDER_SSO_SECRET` | stesso valore sul backend GS |

Senza queste due variabili l’app resta **completamente autonoma**.

## SSO opzionale da Gestione Semplificata

Se l’utente è già loggato su GS, il menu **Siti web** chiama `/api/wb/launch` e apre  
`{WEBSITE_BUILDER_APP_URL}/auth/gs?...` con un ticket firmato.  
Altrimenti si usa login/registrazione locale su questo runtime.

## Struttura

```
server.js                 Avvio Node (PORT da env)
public/                   Hub /website, login, register
src/auth/                 Account locale + SSO
src/modules/website-builder/   API, SQLite, renderer
website-builder-ui/       Editor React (/builder)
templates/                Template a cartelle
```

## Template

1. Copia una cartella in `templates/`
2. Modifica `template.json`
3. Riavvia: l’editor li legge da disco

## Fasi A–J (su main)

| Fase | Contenuto |
|------|-----------|
| HUB | `/website` login locale, SSO opzionale |
| A | SQLite, schema, health |
| B | CRUD siti / pagine / sezioni |
| C | Editor `/builder` + preview |
| D | ≥10 template a cartelle |
| E | Media library |
| F | Pubblicazione e versioni |
| G | SEO + dominio TXT |
| H | AI generate/apply |
| I | RistoSimply read-only |
| J | Limiti piano e hardening |


## Editor

- Anteprima dal vivo (computer, tablet, telefono) con modifica dei testi direttamente sulla pagina.
- 18 tipi di sezione: aggiungi, trascina, duplica, nascondi, elimina; annulla/ripeti e salvataggio automatico.
- Pagine, menu, libreria foto, palette e font, 12 modelli con testi di partenza, cronologia e ripristino.
- SEO per pagina, dati strutturati, sitemap, Google Analytics 4 con consenso.
- Modulo contatti con casella messaggi nell’editor (nessun invio email).
- Il sito pubblicato risponde su `/s/<slug>` oltre che su sottodominio e dominio verificato.

## In produzione

- Montare un **volume persistente** e puntarvi `WEBSITE_BUILDER_SQLITE_PATH` (es. `/data/website-builder.sqlite`)
  e `WB_MEDIA_ROOT` (es. `/data/media`). Senza volume siti, account e foto si perdono a ogni deploy.
- Impostare `SESSION_SECRET` e `WEBSITE_BUILDER_SSO_SECRET` (senza, l’SSO è disattivato).
- AI: `OPENAI_API_KEY` (opzionali `WEBSITE_AI_MODEL`, `WEBSITE_AI_BASE_URL`); non impostare `WEBSITE_AI_OFFLINE`.
- Dopo modifiche all’editor: `npm run build:ui` e includere `website-builder-ui/dist` nel commit.
