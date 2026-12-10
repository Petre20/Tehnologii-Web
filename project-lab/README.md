
# Proiect Tehnologii Web

## Pornire — laboratorul 8 (Django)

Din folderul `project-lab`, la prima rulare:

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python demo/manage.py migrate
python demo/manage.py runserver
```

Deschide http://127.0.0.1:8000/. Pagina de încărcare te trimite la login în două secunde. Poți accesa direct și:

- http://127.0.0.1:8000/home/
- http://127.0.0.1:8000/universities/
- http://127.0.0.1:8000/galerie/
- http://127.0.0.1:8000/chatbot/
- http://127.0.0.1:8000/technologies/
- http://127.0.0.1:8000/contact/

La rulările următoare sunt suficiente:

```sh
source .venv/bin/activate
python demo/manage.py runserver
```

Oprește serverul cu `Ctrl+C`. După migrarea la Django, `python3 -m http.server` și deschiderea directă a fișierelor HTML nu mai randează template-urile.

Loginul păstrează validarea demonstrativă din laboratorul anterior: email de forma `prenume.nume@e-uvt.ro` sau `prenume.nume12@e-uvt.ro`, iar parola are minimum 7 caractere, o literă mică, una mare, o cifră și un caracter special. Paginile de login și înregistrare nu creează conturi și nu implementează autentificare pe server în acest laborator.

Adminul Django este disponibil la `/admin/`. Pentru un cont de administrator local:

```sh
python demo/manage.py createsuperuser
```

## Structură

```text
project-lab/
├── demo/
│   ├── manage.py
│   ├── demo/                   # settings.py, urls.py, asgi.py, wsgi.py
│   └── myapp/
│       ├── urls.py             # rutele aplicației
│       ├── views.py            # randarea paginilor
│       ├── templates/html/     # pagini și template-ul comun base.html
│       └── static/
│           ├── CSS/
│           ├── JS/
│           └── MEDIA/           # logo și fotografii statice
├── TS/                         # surse TypeScript
├── requirements.txt
└── tsconfig.json
```

`myapp` este înregistrată în `INSTALLED_APPS`. Template-urile folosesc `{% url %}` pentru navigare și `{% static %}` pentru resurse. Home, galeria, universitățile, tehnologiile și contactul moștenesc același header și footer.

`runserver` descoperă fișierele din `myapp/static/` prin `django.contrib.staticfiles`. `STATIC_ROOT` (`demo/staticfiles/`) este destinația pentru `collectstatic`. `MEDIA_ROOT` (`demo/media/`) este separat și rezervat fișierelor încărcate de utilizatori; fotografiile galeriei sunt resurse statice.

Setările sunt pentru dezvoltare locală. Variabilele opționale `DJANGO_SECRET_KEY`, `DJANGO_DEBUG` și `DJANGO_ALLOWED_HOSTS` pot fi furnizate din mediu. Baza SQLite și mediul virtual sunt excluse din Git.

## TypeScript și verificări

Fișierele JavaScript compilate sunt incluse. După modificarea surselor din `TS/`:

```sh
npm ci
npm run build
```

Compilarea generează acum `demo/myapp/static/JS/cursor.js` și `demo/myapp/static/JS/galerie.js`. Galeria citește URL-urile imaginilor din HTML-ul generat de Django.

```sh
python demo/manage.py check
python demo/manage.py test myapp
npm run typecheck
npm test
```

Testele Django verifică paginile, navigarea, resursele statice, redirecționarea ecranului de încărcare, configurarea galeriei și protecția CSRF a formularului. Testele JavaScript verifică redirecționarea loginului și folosirea URL-urilor generate de Django în galerie.
