"use strict";
// API Card
// API Name: Open Library Search API
// Base URL: https://openlibrary.org
// Endpoint used: /search.json?q=dracula&limit=10&fields=key,title,author_name,first_publish_year
// HTTP method: GET
// Status code seen: 200
// Auth: No; HTTPS: Yes; CORS: Yes (Access-Control-Allow-Origin: * with Origin header).
// Fields used: numFound, docs[].key, docs[].title, docs[].author_name, docs[].first_publish_year.
// Documentation: https://openlibrary.org/dev/docs/api/search
(() => {
    const form = document.getElementById("searchForm");
    const input = document.getElementById("queryInput");
    const button = document.getElementById("searchBtn");
    const status = document.getElementById("status");
    const results = document.getElementById("results");
    if (!(form instanceof HTMLFormElement) || !(input instanceof HTMLInputElement) ||
        !(button instanceof HTMLButtonElement) || !status || !results) {
        throw new Error("Lipsesc elementele necesare căutării cărților.");
    }
    const searchForm = form;
    const queryInput = input;
    const searchButton = button;
    const statusElement = status;
    const resultsElement = results;
    const STORAGE_KEY = "tw.books.lastQuery";
    let loading = false;
    function setStatus(message, state) {
        statusElement.textContent = message;
        statusElement.dataset.state = state;
    }
    function buildURL(query) {
        return `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}` +
            "&limit=10&fields=key,title,author_name,first_publish_year";
    }
    async function getJSON(url) {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 5000);
        try {
            const response = await fetch(url, { signal: controller.signal });
            if (!response.ok)
                throw new Error(`HTTP ${response.status}`);
            return await response.json();
        }
        catch (error) {
            if (controller.signal.aborted) {
                throw new Error("Cererea a depășit limita de 5 secunde. Încearcă din nou.");
            }
            throw error;
        }
        finally {
            window.clearTimeout(timer);
        }
    }
    // Interfețele TypeScript nu validează automat datele primite prin rețea.
    function isBookResponse(value) {
        if (typeof value !== "object" || value === null)
            return false;
        const response = value;
        return typeof response.numFound === "number" && Number.isFinite(response.numFound) &&
            response.numFound >= 0 && Array.isArray(response.docs) && response.docs.every(book => typeof book === "object" && book !== null &&
            typeof book.key === "string" && typeof book.title === "string" &&
            (book.author_name === undefined || (Array.isArray(book.author_name) &&
                book.author_name.every((author) => typeof author === "string"))) &&
            (book.first_publish_year === undefined || (typeof book.first_publish_year === "number" &&
                Number.isFinite(book.first_publish_year))));
    }
    function createCard(book) {
        const card = document.createElement("article");
        card.className = "book-card";
        const title = document.createElement("h3");
        title.textContent = book.title || "Titlu indisponibil";
        const authors = document.createElement("p");
        const names = book.author_name || [];
        authors.textContent = names.length
            ? `Autori: ${names.slice(0, 3).join(", ")}${names.length > 3 ? ` și alți ${names.length - 3} autori` : ""}`
            : "Autor necunoscut";
        const year = document.createElement("p");
        year.className = "book-year";
        year.textContent = book.first_publish_year !== undefined
            ? `Prima publicare: ${book.first_publish_year}`
            : "Anul primei publicări este necunoscut";
        card.append(title, authors, year);
        // Construim numai URL-uri Open Library valide, fără a accepta linkuri arbitrare din API.
        const workId = book.key.match(/^(?:\/works\/)?(OL\d+W)$/);
        if (workId) {
            const link = document.createElement("a");
            link.href = `https://openlibrary.org/works/${workId[1]}`;
            link.textContent = "Vezi pe Open Library";
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            card.appendChild(link);
        }
        return card;
    }
    function render(data, query) {
        resultsElement.replaceChildren();
        if (!data.docs.length) {
            setStatus(`Nu s-au găsit rezultate pentru „${query}”. Încearcă alt titlu sau autor.`, "empty");
            return;
        }
        const fragment = document.createDocumentFragment();
        data.docs.forEach(book => fragment.appendChild(createCard(book)));
        resultsElement.appendChild(fragment);
        setStatus(`Încărcate ${data.docs.length} cărți din ${data.numFound} rezultate pentru „${query}”.`, "loaded");
    }
    async function search() {
        if (loading)
            return;
        const query = queryInput.value.trim();
        if (!query) {
            setStatus("Introdu un titlu, un autor sau un subiect pentru căutare.", "idle");
            queryInput.focus();
            return;
        }
        loading = true;
        searchButton.disabled = true;
        searchButton.textContent = "Se caută…";
        resultsElement.setAttribute("aria-busy", "true");
        resultsElement.replaceChildren();
        setStatus("Se încarcă…", "loading");
        try {
            const data = await getJSON(buildURL(query));
            if (!isBookResponse(data))
                throw new Error("Răspuns invalid de la Open Library.");
            render(data, query);
            // Stocarea poate fi blocată sau plină; rezultatele rămân utilizabile.
            try {
                localStorage.setItem(STORAGE_KEY, query);
            }
            catch (_a) {
                // Persistența este opțională dacă browserul nu permite localStorage.
            }
        }
        catch (error) {
            const message = error instanceof Error ? error.message : "Eroare necunoscută.";
            setStatus(`Încărcarea a eșuat: ${message}`, "error");
        }
        finally {
            loading = false;
            searchButton.disabled = false;
            searchButton.textContent = "Caută";
            resultsElement.setAttribute("aria-busy", "false");
        }
    }
    searchForm.addEventListener("submit", event => {
        event.preventDefault();
        void search();
    });
    // Scriptul este încărcat cu defer: formularul există deja la restaurarea stării.
    try {
        const lastQuery = localStorage.getItem(STORAGE_KEY);
        if (lastQuery) {
            queryInput.value = lastQuery.slice(0, queryInput.maxLength);
            setStatus("Ultima căutare a fost restaurată. Apasă «Caută» pentru rezultate actualizate.", "idle");
        }
    }
    catch (_a) {
        // Căutarea funcționează și atunci când stocarea locală nu este disponibilă.
    }
})();
