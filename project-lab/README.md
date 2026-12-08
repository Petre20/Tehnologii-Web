# Proiect Tehnologii Web

Deschide `HTML/home.html` în browser. Din meniu poți accesa universitățile și galeria foto. Fișierele JavaScript compilate sunt incluse în `JS/`, deci paginile pot fi deschise direct, fără instalare.

## Laboratorul 6

- `TS/cursor.ts` și `CSS/cursor.css`: cursor care urmărește mouse-ul și își schimbă ciclic culoarea prin `requestAnimationFrame`. Este inclus pe Home și în galerie, fără să blocheze clickurile.
- `HTML/galerie.html`, `CSS/galerie.css` și `TS/galerie.ts`: carusel cu patru fotografii locale, schimbare automată la 3 secunde, navigare circulară, miniaturi, taste săgeată și buton de pauză.
- Animația suplimentară de apariție și zoom a fotografiei este realizată în TypeScript prin Web Animations API.
- Derularea se oprește temporar la hover, la focus în galerie și când fila este ascunsă. Preferința de reducere a mișcării dezactivează animațiile și oprește inițial derularea automată; aceasta poate fi pornită manual.

După modificarea surselor TypeScript:

```sh
npm ci
npm run build
```

Compilatorul folosește `tsconfig.json` și generează `JS/cursor.js` și `JS/galerie.js`. HTML-ul încarcă fișierele `.js`, nu sursele `.ts`.

Verificări:

```sh
npm run typecheck
npm test
```

## Fotografii

Fotografiile demonstrative sunt salvate local și nu reprezintă o anumită universitate din România. Surse Unsplash:

- `MEDIA/g1.jpeg`: https://images.unsplash.com/photo-1541339907198-e08756dedf3f
- `MEDIA/g2.jpeg`: https://images.unsplash.com/photo-1523240795612-9a054b0db644
- `MEDIA/g3.jpeg`: https://images.unsplash.com/photo-1521587760476-6c12a4b040da
- `MEDIA/g4.jpeg`: https://images.unsplash.com/photo-1503676260728-1c00da094a0b
