// Les mêmes URL sont utilisées sur les deux pages pour profiter du cache HTTP.
(() => {
    const connection = navigator.connection;
    const photos = [...document.querySelectorAll('#portfolio img[data-lecture]')];
    const queue = [...photos.map(photo => photo.src), ...photos.map(photo => photo.dataset.lecture)];
    let pending = false;

    function next() {
        if (pending || !queue.length || document.hidden || connection?.saveData ||
            ['slow-2g', '2g'].includes(connection?.effectiveType)) return;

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
