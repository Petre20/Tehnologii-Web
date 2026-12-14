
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
- http://127.0.0.1:8000/books/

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

## Laboratorul 9 — căutare de cărți

Pagina `/books/` folosește [Open Library Search API](https://openlibrary.org/dev/docs/api/search), fără autentificare, prin HTTPS. Cererea GET de verificare a returnat HTTP 200 și `Access-Control-Allow-Origin: *` când a fost trimis antetul `Origin`.

Surse: `TS/books.ts` (inclusiv API Card și interfețele), `demo/myapp/templates/html/books.html`, `demo/myapp/static/CSS/books_style.css`. `npm run build` compilează sursa în `demo/myapp/static/JS/books.js`, folosind configurația strictă existentă.

Caută după titlu, autor sau subiect, de exemplu `Dracula` sau `Tolkien`. Pagina afișează maximum 10 cărți cu titlu, autori, anul primei publicări și link către Open Library. Datele externe sunt validate și afișate prin `createElement` și `textContent`.

Helper-ul generic `getJSON<T>` verifică `response.ok`, anulează cererea după 5000 ms prin `AbortController` și curăță timerul indiferent de rezultat. Butonul este dezactivat în timpul cererii. Ultima căutare reușită este salvată în `localStorage` sub cheia `tw.books.lastQuery` și restaurată la revenire; nu se lansează automat o nouă cerere. Blocarea stocării de către browser nu împiedică afișarea rezultatelor.

`npm test` include verificări cu răspunsuri simulate pentru succes, lipsa rezultatelor, HTTP 404, eroare de rețea, timeout, JSON invalid, persistență și inserarea sigură a textului. Testele Django verifică ruta, navigarea și resursele noii pagini.

Pentru verificarea manuală în DevTools (nu a fost efectuată printr-un browser conectat):

| Scenariu | Pași | Rezultat așteptat |
| --- | --- | --- |
| Succes | Caută `Dracula`; inspectează cererea în Network. | GET, HTTP 200, răspuns JSON și carduri cu rezultate. |
| Persistență | După o căutare reușită, reîncarcă pagina. | Termenul reapare în formular. |
| Fără internet | Network → Offline, apoi lansează o căutare. | „Încărcarea a eșuat…”, apoi butonul devine utilizabil. |
| HTTP 404 | Modifică temporar `/search.json` într-un endpoint inexistent în `buildURL`, compilează și caută; apoi restaurează URL-ul și recompilează. | „Încărcarea a eșuat: HTTP 404”. |
| Fără rezultate | Caută un termen foarte improbabil, de exemplu `zzzz-no-such-book-984731256`. | „Nu s-au găsit rezultate…”. |
| Timeout | Configurează un profil Network cu latență peste 5000 ms și lansează o căutare. | Cerere anulată și mesajul despre limita de 5 secunde. |

## Laboratorul 10 — recenzii și CRUD cu Django ORM

Home include acum secțiunea „Recenziile comunității”, cu recenziile ordonate de la cea mai recentă și un link „Lasă o recenzie”. Fiecare recenzie are email, notă între 1 și 5, comentariu și data trimiterii.

- `/submit-review/`: formular de adăugare.
- `/update-review/<id>/`: formular precompletat pentru editarea unei recenzii.
- `/delete-review/<id>/`: confirmarea ștergerii; doar POST șterge efectiv înregistrarea.

`Review` este definit în `demo/myapp/models.py`, iar `ReviewForm` în `demo/myapp/forms.py`. Formularele validează datele pe server și păstrează valorile introduse când există erori. Modelul include și o constrângere în baza de date pentru intervalul notei. Data inițială nu se schimbă la editare. Paginile moștenesc `base.html` și folosesc `CSS/reviews_style.css`, în aceeași paletă cu Home.

Recenziile sunt salvate în SQLite, în fișierul local `demo/db.sqlite3`. Nu este necesar un server separat de baze de date. După descărcarea actualizării, aplică migrația inclusă înainte de a porni serverul:

```sh
source .venv/bin/activate
python demo/manage.py migrate
python demo/manage.py runserver
```

Nu trebuie regenerată migrația existentă; `makemigrations` este necesar doar după modificarea modelelor. Datele locale nu sunt incluse în Git, dar schema tabelului este definită în `demo/myapp/migrations/0001_initial.py`.

Operațiile reușite redirecționează la Home și afișează un mesaj. ID-urile inexistente întorc 404. Toate formularele folosesc CSRF; accesarea paginii de ștergere prin GET nu modifică baza de date. Comentariile sunt afișate cu escaparea HTML activată.

Recenziile sunt disponibile și în adminul Django. Pentru acest laborator, adăugarea, editarea și ștergerea din paginile publice nu necesită autentificare; loginul rămâne demonstrativ.

Verificări automate:

```sh
python demo/manage.py test myapp
python demo/manage.py makemigrations --check --dry-run
```

Testele folosesc o bază temporară separată și verifică operațiile CRUD, validarea, ordonarea, protecția CSRF, păstrarea datei la editare și absența modificărilor la cereri invalide.
