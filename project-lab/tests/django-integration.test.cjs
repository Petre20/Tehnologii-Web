const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const scripts = path.join(__dirname, "../demo/myapp/static/JS");

test("loginul păstrează validarea și folosește ruta injectată de Django", () => {
    let submit;
    const form = {
        dataset: { homeUrl: "/portal/home/" },
        addEventListener(type, callback) { submit = callback; }
    };
    const email = { value: "invalid@example.com" };
    const password = { value: "Parola1!" };
    const window = { location: { href: "" } };
    const context = {
        document: { getElementById: id => ({ loginForm: form, email, password })[id] },
        window, alert() {}
    };
    vm.runInNewContext(fs.readFileSync(path.join(scripts, "login.js"), "utf8"), context);
    submit({ preventDefault() {} });
    assert.equal(window.location.href, "");
    email.value = "prenume.nume12@e-uvt.ro";
    password.value = "weak";
    submit({ preventDefault() {} });
    assert.equal(window.location.href, "");
    password.value = "Parola1!";
    submit({ preventDefault() {} });
    assert.equal(window.location.href, "/portal/home/");
});

test("galeria navighează folosind URL-urile statice din HTML, inclusiv un prefix", () => {
    class Element {
        constructor() { this.listeners = {}; }
        addEventListener(type, callback) { this.listeners[type] = callback; }
        setAttribute() {}
    }
    class ImageElement extends Element {}
    const elements = Object.fromEntries([
        "gallery-carousel", "image-caption", "image-counter", "previous-image", "next-image", "pause-carousel"
    ].map(id => [id, new Element()]));
    const image = new ImageElement();
    elements["carousel-image"] = image;
    const thumbnails = Array.from({ length: 4 }, () => new Element());
    const sources = Array.from({ length: 4 }, (_, index) => ({ src: `/portal/static/MEDIA/g${index + 1}.jpeg` }));
    let tick;
    const context = {
        document: {
            hidden: false,
            getElementById: id => elements[id],
            querySelectorAll: selector => selector === ".thumbnail img" ? sources : thumbnails,
            addEventListener() {}
        },
        window: {
            matchMedia: () => ({ matches: false, addEventListener() {} }),
            setInterval(callback, delay) { tick = callback; assert.equal(delay, 3000); return 1; },
            clearInterval() {}
        },
        HTMLImageElement: ImageElement, Image: ImageElement, Node: Element
    };
    vm.runInNewContext(fs.readFileSync(path.join(scripts, "galerie.js"), "utf8"), context);
    assert.equal(image.src, "/portal/static/MEDIA/g1.jpeg");
    elements["next-image"].listeners.click();
    assert.equal(image.src, "/portal/static/MEDIA/g2.jpeg");
    tick();
    assert.equal(image.src, "/portal/static/MEDIA/g3.jpeg");
    thumbnails[3].listeners.click();
    assert.equal(image.src, "/portal/static/MEDIA/g4.jpeg");
    tick();
    assert.equal(image.src, "/portal/static/MEDIA/g1.jpeg");
});
