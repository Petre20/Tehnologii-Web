(() => {
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const cursor = document.createElement("div");
    cursor.id = "cursor";
    cursor.setAttribute("aria-hidden", "true");
    document.body.appendChild(cursor);

    let hue = 0;
    let animationFrame: number | null = null;

    function animateColor(): void {
        hue = (hue + 1) % 360;
        const color = `hsl(${hue}, 85%, 60%)`;
        cursor.style.backgroundColor = color;
        cursor.style.boxShadow = `0 0 15px ${color}`;
        animationFrame = requestAnimationFrame(animateColor);
    }

    function hideCursor(): void {
        cursor.classList.remove("visible");
        if (animationFrame !== null) {
            cancelAnimationFrame(animationFrame);
            animationFrame = null;
        }
    }

    document.addEventListener("mousemove", (event: MouseEvent) => {
        if (!finePointer.matches || document.hidden) return;

        cursor.style.left = `${event.clientX}px`;
        cursor.style.top = `${event.clientY}px`;
        cursor.classList.add("visible");

        if (animationFrame === null && !reducedMotion.matches) {
            animateColor();
        }
    });

    document.addEventListener("mouseout", (event: MouseEvent) => {
        if (event.relatedTarget === null) hideCursor();
    });
    document.addEventListener("visibilitychange", hideCursor);
    window.addEventListener("blur", hideCursor);
    finePointer.addEventListener("change", hideCursor);
    reducedMotion.addEventListener("change", hideCursor);
})();
