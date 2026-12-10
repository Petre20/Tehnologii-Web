const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../demo/myapp/static/JS/books.js"), "utf8");
const fixture = {
    numFound: 12,
    docs: [{ key: "/works/OL85892W", title: "Dracula", author_name: ["Bram Stoker"], first_publish_year: 1897 }]
};
const response = data => ({ ok: true, json: async () => data });
const flush = () => new Promise(resolve => setImmediate(resolve));

class Element {
    constructor(tag = "div") {
        this.tag = tag;
        this.children = [];
        this.listeners = {};
        this.attributes = {};
        this.dataset = {};
        this.textContent = "";
    }
    addEventListener(type, callback) { this.listeners[type] = callback; }
    setAttribute(name, value) { this.attributes[name] = value; }
    append(...nodes) { nodes.forEach(node => this.appendChild(node)); }
    appendChild(node) {
        this.children.push(...(node.tag === "fragment" ? node.children : [node]));
    }
    replaceChildren() { this.children = []; }
    focus() { this.focused = true; }
    set innerHTML(value) { throw new Error("Datele nu trebuie inserate cu innerHTML"); }
}
class Form extends Element {}
class Input extends Element {}
class Button extends Element {}

function setup({ fetcher = async () => response(fixture), lastQuery = null, storageBlocked = false } = {}) {
    const elements = {
        searchForm: new Form(), queryInput: new Input(), searchBtn: new Button(),
        status: new Element("p"), results: new Element()
    };
    elements.queryInput.value = "";
    elements.queryInput.maxLength = 200;
    const storage = new Map(lastQuery ? [["tw.books.lastQuery", lastQuery]] : []);
    const timers = new Map();
    const calls = [];
    let timerId = 0;
    const context = {
        document: {
            getElementById: id => elements[id],
            createElement: tag => new Element(tag),
            createDocumentFragment: () => new Element("fragment")
        },
        window: {
            setTimeout(callback, delay) {
                const id = ++timerId;
                timers.set(id, { callback, delay });
                return id;
            },
            clearTimeout(id) { timers.delete(id); }
        },
        localStorage: {
            getItem(key) {
                if (storageBlocked) throw new Error("Storage blocked");
                return storage.get(key) || null;
            },
            setItem(key, value) {
                if (storageBlocked) throw new Error("Storage blocked");
                storage.set(key, value);
            }
        },
        fetch: (url, options) => {
            calls.push({ url, options });
            return fetcher(url, options);
        },
        HTMLFormElement: Form, HTMLInputElement: Input, HTMLButtonElement: Button,
        AbortController, Error
    };
    vm.runInNewContext(source, context);
    function submit(query) {
        if (query !== undefined) elements.queryInput.value = query;
        let prevented = false;
        elements.searchForm.listeners.submit({ preventDefault() { prevented = true; } });
        assert.equal(prevented, true);
    }
    return { elements, storage, timers, calls, submit };
}

test("căutarea goală nu contactează API-ul", async () => {
    const app = setup();
    app.submit("   ");
    await flush();
    assert.equal(app.calls.length, 0);
    assert.equal(app.elements.queryInput.focused, true);
    assert.equal(app.elements.status.dataset.state, "idle");
});

test("URL-ul encodează termenul; rezultatele și ultima căutare sunt afișate și salvate", async () => {
    const app = setup();
    app.submit("  Bram & Știință?  ");
    assert.equal(app.elements.status.dataset.state, "loading");
    assert.equal(app.elements.searchBtn.disabled, true);
    assert.equal([...app.timers.values()][0].delay, 5000);
    await flush();
    assert.equal(new URL(app.calls[0].url).searchParams.get("q"), "Bram & Știință?");
    assert.equal(new URL(app.calls[0].url).searchParams.get("limit"), "10");
    assert.equal(app.elements.status.dataset.state, "loaded");
    assert.equal(app.elements.results.children.length, 1);
    assert.equal(app.elements.results.children[0].children[0].textContent, "Dracula");
    assert.equal(app.elements.results.children[0].children[3].href, "https://openlibrary.org/works/OL85892W");
    assert.equal(app.storage.get("tw.books.lastQuery"), "Bram & Știință?");
    assert.equal(app.elements.searchBtn.disabled, false);
    assert.equal(app.elements.results.attributes["aria-busy"], "false");
    assert.equal(app.timers.size, 0);
});

test("restaurează căutarea fără a face cereri automate", () => {
    const app = setup({ lastQuery: "Dracula" });
    assert.equal(app.elements.queryInput.value, "Dracula");
    assert.equal(app.calls.length, 0);
    assert.match(app.elements.status.textContent, /restaurată/);
});

test("lipsa rezultatelor are stare proprie și înlocuiește rezultatele anterioare", async () => {
    let data = fixture;
    const app = setup({ fetcher: async () => response(data) });
    app.submit("Dracula");
    await flush();
    data = { numFound: 0, docs: [] };
    app.submit("zzzz-fără-rezultate");
    await flush();
    assert.equal(app.elements.status.dataset.state, "empty");
    assert.equal(app.elements.results.children.length, 0);
    assert.equal(app.elements.searchBtn.disabled, false);
});

test("HTTP 404 este tratat explicit și permite o reîncercare", async () => {
    let fail = true;
    const app = setup({ fetcher: async () => fail ? { ok: false, status: 404 } : response(fixture) });
    app.submit("Dracula");
    await flush();
    assert.equal(app.elements.status.dataset.state, "error");
    assert.match(app.elements.status.textContent, /HTTP 404/);
    assert.equal(app.elements.searchBtn.disabled, false);
    assert.equal(app.timers.size, 0);
    fail = false;
    app.submit("Dracula");
    await flush();
    assert.equal(app.elements.status.dataset.state, "loaded");
});

test("eroarea de rețea este afișată fără a suprascrie ultima căutare reușită", async () => {
    const app = setup({ lastQuery: "Dracula", fetcher: async () => { throw new Error("Failed to fetch"); } });
    app.submit("Tolkien");
    await flush();
    assert.equal(app.elements.status.dataset.state, "error");
    assert.match(app.elements.status.textContent, /Failed to fetch/);
    assert.equal(app.elements.searchBtn.disabled, false);
    assert.equal(app.storage.get("tw.books.lastQuery"), "Dracula");
    assert.equal(app.timers.size, 0);
});

test("timeout-ul anulează cererea și reabilitează butonul", async () => {
    const app = setup({ fetcher: (url, { signal }) => new Promise((resolve, reject) => {
        signal.addEventListener("abort", () => reject(new Error("Aborted")));
    }) });
    app.submit("Dracula");
    [...app.timers.values()][0].callback();
    await flush();
    assert.equal(app.calls[0].options.signal.aborted, true);
    assert.equal(app.elements.status.dataset.state, "error");
    assert.match(app.elements.status.textContent, /5 secunde/);
    assert.equal(app.elements.searchBtn.disabled, false);
    assert.equal(app.timers.size, 0);
});

test("JSON-ul invalid și structurile neașteptate devin erori controlate", async () => {
    for (const fetcher of [
        async () => ({ ok: true, json: async () => { throw new Error("Invalid JSON"); } }),
        async () => response({ numFound: 1, docs: [{ title: 123 }] }),
        async () => response({ numFound: 1, docs: [{ key: "/works/OL1W", title: "Book", author_name: [null] }] })
    ]) {
        const app = setup({ fetcher });
        app.submit("book");
        await flush();
        assert.equal(app.elements.status.dataset.state, "error");
        assert.equal(app.elements.searchBtn.disabled, false);
        assert.equal(app.elements.results.children.length, 0);
        assert.equal(app.timers.size, 0);
    }
});

test("datele API rămân text, linkurile nesigure sunt ignorate și câmpurile opționale au fallback", async () => {
    const title = '<img src=x onerror="alert(1)">';
    const app = setup({ fetcher: async () => response({ numFound: 1, docs: [{ key: "javascript:alert(1)", title }] }) });
    app.submit("book");
    await flush();
    const card = app.elements.results.children[0];
    assert.equal(card.children[0].textContent, title);
    assert.equal(card.children[1].textContent, "Autor necunoscut");
    assert.equal(card.children.length, 3);
    assert.ok(card.children.every(child => child.tag !== "img" && child.tag !== "a"));
});

test("căutarea funcționează și dacă localStorage este blocat", async () => {
    const app = setup({ storageBlocked: true });
    app.submit("Dracula");
    await flush();
    assert.equal(app.elements.status.dataset.state, "loaded");
    assert.equal(app.elements.results.children.length, 1);
});

test("submiturile repetate în timpul încărcării nu dublează cererile", async () => {
    let finish;
    const app = setup({ fetcher: () => new Promise(resolve => { finish = resolve; }) });
    app.submit("Dracula");
    app.submit("alt termen");
    assert.equal(app.calls.length, 1);
    finish(response(fixture));
    await flush();
    assert.equal(app.storage.get("tw.books.lastQuery"), "Dracula");
    assert.equal(app.elements.status.dataset.state, "loaded");
});
