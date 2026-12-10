(() => {
    // URL-urile sunt generate în template cu {% static %}, nu relative la ruta paginii.
    const images: string[] = Array.from(
        document.querySelectorAll<HTMLImageElement>(".thumbnail img"),
        image => image.src
    );
    const descriptions = [
        { title: "Bucuria absolvirii", alt: "Absolvenți în robe care aruncă tocile în aer" },
        { title: "Învățăm împreună", alt: "Studenți care lucrează împreună la o masă, cu laptopuri și caiete" },
        { title: "Un loc pentru idei", alt: "Rafturi de bibliotecă pline cu volume vechi" },
        { title: "Descoperim în fiecare zi", alt: "Cărți, un măr, creioane colorate și cuburi cu litere pe o masă" }
    ];

    const mainImage = document.getElementById("carousel-image");
    const carousel = document.getElementById("gallery-carousel");
    const caption = document.getElementById("image-caption");
    const counter = document.getElementById("image-counter");
    const previousButton = document.getElementById("previous-image");
    const nextButton = document.getElementById("next-image");
    const pauseButton = document.getElementById("pause-carousel");
    const thumbnails = document.querySelectorAll<HTMLButtonElement>(".thumbnail");

    if (!(mainImage instanceof HTMLImageElement) || !carousel || !caption || !counter ||
        !previousButton || !nextButton || !pauseButton ||
        images.length !== descriptions.length || thumbnails.length !== images.length) {
        throw new Error("Lipsesc elementele necesare galeriei foto.");
    }

    // Referințele sunt validate înainte de a instala evenimentele.
    const imageElement = mainImage;
    const carouselElement = carousel;
    const captionElement = caption;
    const counterElement = counter;
    const pauseElement = pauseButton;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let currentIndex = 0;
    let intervalId: number | null = null;
    let userPaused = reducedMotion.matches;
    let pointerInside = false;
    let focusInside = false;
    let imageAnimation: Animation | null = null;

    function showImage(index: number): void {
        currentIndex = (index + images.length) % images.length;
        imageElement.src = images[currentIndex];
        imageElement.alt = descriptions[currentIndex].alt;
        captionElement.textContent = descriptions[currentIndex].title;
        counterElement.textContent = `${currentIndex + 1} / ${images.length}`;

        thumbnails.forEach((thumbnail, thumbnailIndex) => {
            thumbnail.setAttribute("aria-pressed", String(thumbnailIndex === currentIndex));
        });
    }

    function showNextImage(): void {
        showImage(currentIndex + 1);
    }

    function updatePlayback(): void {
        if (intervalId !== null) {
            window.clearInterval(intervalId);
            intervalId = null;
        }

        pauseElement.textContent = userPaused ? "Pornește derularea" : "Pauză";
        pauseElement.setAttribute("aria-pressed", String(userPaused));
        const paused = userPaused || pointerInside || focusInside || document.hidden;
        carouselElement.setAttribute("aria-live", paused ? "polite" : "off");

        if (!paused) {
            intervalId = window.setInterval(showNextImage, 3000);
        }
    }

    previousButton.addEventListener("click", () => {
        showImage(currentIndex - 1);
        updatePlayback();
    });
    nextButton.addEventListener("click", () => {
        showNextImage();
        updatePlayback();
    });
    pauseElement.addEventListener("click", () => {
        userPaused = !userPaused;
        updatePlayback();
    });
    thumbnails.forEach((thumbnail, index) => {
        thumbnail.addEventListener("click", () => {
            showImage(index);
            updatePlayback();
        });
    });

    carouselElement.addEventListener("keydown", (event: KeyboardEvent) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        showImage(currentIndex + (event.key === "ArrowLeft" ? -1 : 1));
        updatePlayback();
    });

    // Oprim temporar derularea cât timp utilizatorul interacționează cu galeria.
    carouselElement.addEventListener("mouseenter", () => {
        pointerInside = true;
        updatePlayback();
    });
    carouselElement.addEventListener("mouseleave", () => {
        pointerInside = false;
        updatePlayback();
    });
    carouselElement.addEventListener("focusin", () => {
        focusInside = true;
        updatePlayback();
    });
    carouselElement.addEventListener("focusout", (event: FocusEvent) => {
        focusInside = event.relatedTarget instanceof Node && carouselElement.contains(event.relatedTarget);
        updatePlayback();
    });
    document.addEventListener("visibilitychange", updatePlayback);

    // Animație suplimentară realizată în TypeScript (cerința 12).
    imageElement.addEventListener("load", () => {
        imageAnimation?.cancel();
        if (!reducedMotion.matches) {
            imageAnimation = imageElement.animate([
                { opacity: 0.3, transform: "scale(1.04)" },
                { opacity: 1, transform: "scale(1)" }
            ], { duration: 500, easing: "ease-out" });
        }
    });
    reducedMotion.addEventListener("change", () => {
        if (reducedMotion.matches) {
            userPaused = true;
            imageAnimation?.cancel();
        }
        updatePlayback();
    });

    // Preîncărcăm fotografiile locale pentru treceri rapide între imagini.
    images.forEach(source => {
        const image = new Image();
        image.src = source;
    });
    showImage(0);
    updatePlayback();
})();
