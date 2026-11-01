"use strict";

// Folosim HTTPS atunci când pagina este servită prin HTTPS (fără mixed content).
const API_URL = `${window.location.protocol === "https:" ? "https:" : "http:"}//universities.hipolabs.com/search?country=Romania`;
const statusElement = document.getElementById("status");
const tbody = document.getElementById("tbody");
const qInput = document.getElementById("q");
const exportButton = document.getElementById("export-csv");
const reloadButton = document.getElementById("reload");
const table = document.getElementById("universities-table");
let all = [];
let filtered = [];
let loading = false;
let loaded = false;

function setStatus(text, isError = false) {
    statusElement.textContent = text;
    statusElement.classList.toggle("error", isError);
}

function getWebsite(university) {
    const website = university.web_pages?.[0];
    if (typeof website !== "string") return "";

    try {
        const url = new URL(website);
        return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch {
        return "";
    }
}

function render(data) {
    tbody.replaceChildren();

    if (!data.length) {
        const cell = document.createElement("td");
        cell.colSpan = 3;
        cell.textContent = "Nu există universități de afișat.";
        const row = document.createElement("tr");
        row.appendChild(cell);
        tbody.appendChild(row);
        return;
    }

    const fragment = document.createDocumentFragment();
    data.forEach(university => {
        const row = document.createElement("tr");
        const name = document.createElement("td");
        const country = document.createElement("td");
        const website = document.createElement("td");
        // Datele externe sunt text, nu HTML executabil.
        name.textContent = university.name || "";
        country.textContent = university.country || "";
        const url = getWebsite(university);

        if (url) {
            const link = document.createElement("a");
            link.href = url;
            link.textContent = url;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            website.appendChild(link);
        } else {
            website.textContent = "Indisponibil";
        }

        row.append(name, country, website);
        fragment.appendChild(row);
    });
    tbody.appendChild(fragment);
}

function applyFilter() {
    if (loading || !loaded) return;

    const query = qInput.value.trim().toLocaleLowerCase("ro");
    filtered = query
        ? all.filter(university => (university.name || "").toLocaleLowerCase("ro").includes(query))
        : all;
    render(filtered);
    exportButton.disabled = filtered.length === 0;
    setStatus(query
        ? `Filtrate: ${filtered.length} din ${all.length} rezultate.`
        : `Încărcat (${all.length} rezultate).`);
}

async function loadUniversities() {
    if (loading) return;
    loading = true;
    loaded = false;
    all = [];
    filtered = [];
    exportButton.disabled = true;
    reloadButton.disabled = true;
    table.setAttribute("aria-busy", "true");
    tbody.replaceChildren();
    setStatus("Se încarcă…");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
        const response = await fetch(API_URL, { signal: controller.signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const data = await response.json();
        if (!Array.isArray(data) || data.some(university =>
            !university || typeof university.name !== "string" || typeof university.country !== "string"
        )) {
            throw new Error("Răspuns invalid de la API");
        }

        all = data;
        loaded = true;
    } catch {
        render([]);
        setStatus("Eroare la încărcare. Verifică conexiunea și apasă «Reîncarcă lista» pentru a încerca din nou.", true);
    } finally {
        clearTimeout(timeout);
        loading = false;
        reloadButton.disabled = false;
        table.setAttribute("aria-busy", "false");
    }

    if (loaded) applyFilter();
}

function exportCSV(data) {
    if (!data.length) {
        setStatus("Nu există date de exportat.");
        return;
    }

    const header = ["Nume", "Țara", "Site"];
    const rows = data.map(university => [
        university.name || "",
        university.country || "",
        getWebsite(university)
    ]);
    const csvContent = [header, ...rows]
        .map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(","))
        .join("\r\n");
    // BOM păstrează diacriticele la deschiderea fișierului în Excel.
    const blob = new Blob(["\uFEFF", csvContent], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "universitati-romania.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

qInput.addEventListener("input", applyFilter);
exportButton.addEventListener("click", () => exportCSV(filtered));
reloadButton.addEventListener("click", loadUniversities);
loadUniversities();
