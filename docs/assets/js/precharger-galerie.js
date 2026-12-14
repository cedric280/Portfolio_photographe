// Les mêmes URL sont utilisées sur les deux pages pour profiter du cache HTTP.
(() => {
    const connection = navigator.connection;
    const photos = [...document.querySelectorAll('#portfolio img[data-lecture]')];
    const queue = [...photos.map(photo => photo.getAttribute('src')), ...photos.map(photo => photo.dataset.lecture)];
    let catalogRequested = false;

    function loadCovers() {
        catalogRequested = true;
        const script = document.createElement('script');
        script.src = 'assets/js/catalogue.js';
        script.fetchPriority = 'low';
        script.onload = () => {
            const covers = new Map();
            for (const photo of window.portfolioPhotos || []) {
                if (!covers.has(photo.album)) covers.set(photo.album, photo.thumb);
            }
            const existing = new Set(photos.map(photo => photo.getAttribute('src')));
            queue.unshift(...[...covers.values()].filter(url => !existing.has(url)));
            schedule();
        };
        document.head.append(script);
    }

    let pending = false;

    function next() {
        if (pending || !queue.length || document.hidden || connection?.saveData ||
            ['slow-2g', '2g'].includes(connection?.effectiveType)) return;

        if (!catalogRequested) loadCovers();
        pending = true;
        const image = new Image();
        image.fetchPriority = 'low';
        image.decoding = 'async';
        image.onload = image.onerror = () => {
            pending = false;
            schedule();
        };
        image.src = queue.shift();
    }

    function schedule() {
        if (!queue.length) return;
        if ('requestIdleCallback' in window) window.requestIdleCallback(next, { timeout: 1800 });
        else window.setTimeout(next, 150);
    }

    document.addEventListener('visibilitychange', schedule);
    connection?.addEventListener('change', schedule);
    requestAnimationFrame(() => requestAnimationFrame(schedule));
})();
