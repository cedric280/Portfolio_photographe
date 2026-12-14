(() => {
    const photos = window.portfolioPhotos;
    const groups = new Map();
    for (const photo of photos) {
        if (!groups.has(photo.album)) groups.set(photo.album, []);
        groups.get(photo.album).push(photo);
    }
    const albumNames = [...groups.keys()].sort((a, b) =>
        a.localeCompare(b, 'fr', { numeric: true, sensitivity: 'base' })
    );
    const grid = document.getElementById('mosaic');
    const filters = document.getElementById('albums');
    const select = document.getElementById('album-select');
    const more = document.getElementById('more');
    const viewer = document.getElementById('viewer');
    const large = document.getElementById('large-photo');
    const steps = viewer.querySelectorAll('[data-step]');
    let viewing = [];
    let visible = [];
    let drawn = 0;
    let current = 0;
    let generation = 0;

    const stage = viewer.querySelector('.photo-stage');
    const track = viewer.querySelector('.photo-track');
    const slides = [...track.children];
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const cache = new Map();
    let drag;
    let motion;

    function wrap(index) {
        return (index + viewing.length) % viewing.length;
    }

    function prepare(url, priority) {
        const cached = cache.get(url);
        if (cached) {
            if (priority === 'high') cached.image.fetchPriority = priority;
            return cached;
        }
        const image = new Image();
        image.decoding = 'async';
        image.fetchPriority = priority;
        image.src = url;
        const entry = { image, ready: false };
        entry.done = image.decode().then(() => {
            entry.ready = true;
        }).catch(() => {
            if (cache.get(url) === entry) cache.delete(url);
        });
        cache.set(url, entry);
        return entry;
    }

    function settle(offset) {
        motion?.cancel();
        track.style.removeProperty('transform');
        if (offset && !reducedMotion.matches) {
            motion = track.animate([
                { transform: 'translateX(calc(-100% + ' + offset + 'px))' },
                { transform: 'translateX(-100%)' }
            ], { duration: 190, easing: 'ease-out' });
        }
    }

    function showPhoto(index, initialSrc) {
        const version = ++generation;
        const step = index - current;
        const offset = drag?.offset || 0;
        drag = null;
        current = wrap(index);
        const photo = viewing[current];
        const caption = document.getElementById('large-caption');
        caption.textContent = (current + 1) + ' / ' + viewing.length + '  ·  ' + photo.album + ' — ' + photo.title;
        for (const button of steps) button.hidden = viewing.length < 2;

        // Limiter la mémoire à trois grands formats et cinq aperçus par album.
        const retained = new Set();
        const conserveData = navigator.connection?.saveData;
        function request(url, priority) {
            retained.add(url);
            return prepare(url, priority);
        }

        for (const delta of [0, 1, -1]) {
            const slide = slides[delta + 1];
            if (delta && viewing.length === 1) {
                slide.removeAttribute('src');
                continue;
            }
            const item = viewing[wrap(current + delta)];
            const thumb = request(item.thumb, delta ? 'low' : 'high');
            const full = delta && conserveData ? null : request(item.full, delta ? 'low' : 'high');
            if (delta) slide.removeAttribute('src');
            else if (initialSrc) large.src = initialSrc;

            function displayReady() {
                if (version !== generation || !viewer.open) return;
                const ready = full?.ready ? full : thumb;
                if (ready.ready && slide.src !== ready.image.src) slide.src = ready.image.src;
            }
            displayReady();
            if (!thumb.ready) thumb.done.then(displayReady);
            if (full && !full.ready) full.done.then(displayReady);
            if (!delta) {
                large.alt = item.alt;
                Promise.all([thumb.done, full.done]).then(() => {
                    if (version === generation && !thumb.ready && !full.ready) {
                        large.removeAttribute('src');
                        caption.textContent += ' · Photo indisponible';
                    }
                });
            }
        }
        if (!conserveData && viewing.length > 3) {
            for (const delta of [2, -2]) request(viewing[wrap(current + delta)].thumb, 'low');
        }
        for (const url of cache.keys()) {
            if (!retained.has(url)) cache.delete(url);
        }
        const canSlide = !initialSrc && viewing.length > 1 &&
            (cache.get(photo.thumb)?.ready || cache.get(photo.full)?.ready);
        settle(canSlide ? offset + step * stage.clientWidth : 0);
    }

    function cancelDrag() {
        if (!drag) return;
        settle(drag.offset);
        drag = null;
    }

    stage.addEventListener('pointerdown', event => {
        if (!event.isPrimary) return cancelDrag();
        if (event.pointerType !== 'touch' || viewing.length < 2 || window.visualViewport?.scale > 1) return;
        stage.setPointerCapture(event.pointerId);
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY, offset: 0 };
    });
    stage.addEventListener('pointermove', event => {
        if (drag?.id !== event.pointerId || reducedMotion.matches) return;
        const dx = event.clientX - drag.x;
        if (Math.abs(dx) < Math.abs(event.clientY - drag.y)) return;
        motion?.cancel();
        const neighbor = dx < 0 ? slides[2] : slides[0];
        drag.offset = neighbor.naturalWidth ? dx : dx * 0.12;
        track.style.transform = 'translateX(calc(-100% + ' + drag.offset + 'px))';
    });
    stage.addEventListener('pointerup', event => {
        if (drag?.id !== event.pointerId) return;
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        if (Math.abs(dx) < Math.min(56, stage.clientWidth * 0.12) || Math.abs(dx) < Math.abs(dy) * 1.4) {
            return cancelDrag();
        }
        showPhoto(current + (dx < 0 ? 1 : -1));
    });
    stage.addEventListener('lostpointercapture', cancelDrag);
    viewer.addEventListener('close', () => {
        if (viewer.open) return;
        generation++;
        drag = null;
        settle(0);
        cache.clear();
        for (const slide of slides) slide.removeAttribute('src');
    });

    function makePhoto(items, index, priority) {
        const photo = items[index];
        const link = document.createElement('a');
        link.href = photo.full;
        link.className = 'photo';
        link.setAttribute('aria-label', 'Agrandir « ' + photo.title + ' », ' + photo.album);
        const img = new Image();
        img.decoding = 'async';
        img.loading = priority ? 'eager' : 'lazy';
        img.alt = photo.alt;
        img.src = photo.thumb;
        if (photo.display && index === 0 && items.length >= 3) {
            img.sizes = '(max-width:740px) 92vw, 48vw';
            img.srcset = photo.thumb + ' 480w, ' + photo.display + ' 1024w';
        }
        const caption = document.createElement('span');
        caption.className = 'photo-caption';
        const title = document.createElement('strong');
        title.textContent = photo.title;
        const album = document.createElement('small');
        album.textContent = photo.album;
        caption.append(album, title);
        link.append(img, caption);
        link.addEventListener('click', event => {
            if (!viewer.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            viewing = items;
            viewer.showModal();
            showPhoto(index, img.currentSrc || img.src);
        });
        return link;
    }

    function showGroups() {
        for (const album of albumNames) {
            const items = groups.get(album);
            const section = document.createElement('section');
            section.className = 'event-group';
            const heading = document.createElement('h3');
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = album;
            const count = document.createElement('span');
            count.textContent = items.length + (items.length > 1 ? ' photos' : ' photo') + ' →';
            button.append(count);
            button.addEventListener('click', () => {
                filter(album);
                document.getElementById('collection-title').focus();
            });
            heading.append(button);
            const tiles = document.createElement('div');
            tiles.className = 'event-tiles';
            for (let index = 0; index < Math.min(items.length, 3); index++) {
                tiles.append(makePhoto(items, index, !grid.childElementCount));
            }
            section.append(heading, tiles);
            grid.append(section);
        }
    }

    function appendBatch() {
        const end = Math.min(drawn + 24, visible.length);
        const fragment = document.createDocumentFragment();
        while (drawn < end) {
            fragment.append(makePhoto(visible, drawn, drawn < 3));
            drawn++;
        }
        grid.append(fragment);
        more.hidden = drawn === visible.length;
    }

    function filter(album) {
        visible = album ? groups.get(album) : photos;
        drawn = 0;
        select.value = album;
        filters.querySelectorAll('button').forEach(button => {
            button.setAttribute('aria-pressed', String(button.value === album));
        });
        document.getElementById('collection-title').textContent = album || 'Tous les événements';
        document.getElementById('photo-count').textContent = visible.length + (visible.length > 1 ? ' photographies' : ' photographie');
        grid.replaceChildren();
        grid.classList.toggle('mosaic', Boolean(album));
        grid.classList.toggle('feature-first', Boolean(album) && visible.length >= 3);
        more.hidden = true;
        cache.clear();
        if (!album) {
            showGroups();
            return;
        }
        appendBatch();
        // Préparer la première ouverture pendant la consultation de la mosaïque.
        if (!navigator.connection?.saveData && !document.hidden) {
            for (const item of visible.slice(0, 2)) prepare(item.full, 'low');
            prepare(visible[visible.length - 1].thumb, 'low');
        }
    }

    for (const album of ['', ...albumNames]) {
        const name = album || 'Tous les événements';
        const total = album ? groups.get(album).length : photos.length;
        const button = document.createElement('button');
        button.type = 'button';
        button.value = album;
        button.textContent = name;
        const counter = document.createElement('span');
        counter.textContent = total;
        button.append(counter);
        button.addEventListener('click', () => filter(album));
        filters.append(button);
        select.add(new Option(name + ' (' + total + ')', album));
    }
    select.addEventListener('change', () => filter(select.value));
    more.addEventListener('click', () => {
        const firstNew = drawn;
        appendBatch();
        grid.children[firstNew]?.focus();
    });
    steps.forEach(button => button.addEventListener('click', () => showPhoto(current + Number(button.dataset.step))));
    viewer.addEventListener('keydown', event => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            showPhoto(current + (event.key === 'ArrowLeft' ? -1 : 1));
        }
    });
    document.getElementById('close-view').addEventListener('click', () => viewer.close());
    filter('');
})();
