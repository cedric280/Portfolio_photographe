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

    const positions = new Map();
    const caption = document.getElementById('large-caption');
    const previousAlbum = viewer.querySelector('.previous-album');
    const nextAlbum = viewer.querySelector('.next-album');

    function adjacentAlbum(direction) {
        const index = albumNames.indexOf(viewing[current].album);
        const name = albumNames[(index + direction + albumNames.length) % albumNames.length];
        return groups.get(name);
    }

    function settle(axis, offset) {
        motion?.cancel();
        track.style.removeProperty('transform');
        if (!offset || reducedMotion.matches) return;
        motion = track.animate([
            { transform: 'translate' + axis + '(' + offset + 'px)' },
            { transform: 'translate' + axis + '(0px)' }
        ], { duration: 190, easing: 'ease-out' });
    }

    function showPhoto(index, initialSrc) {
        current = wrap(index);
        positions.set(viewing, current);
        const version = ++generation;
        const photo = viewing[current];
        caption.textContent = (current + 1) + ' / ' + viewing.length + '  ·  ' + photo.album + ' — ' + photo.title;
        for (const button of steps) button.hidden = viewing.length < 2;
        large.alt = photo.alt;

        const retained = new Set();
        const conserveData = navigator.connection?.saveData;
        function request(url, priority) {
            retained.add(url);
            return prepare(url, priority);
        }

        // Les cinq positions forment une croix autour de la photo ouverte.
        function render(slide, item, preloadFull) {
            if (!item) {
                slide.removeAttribute('src');
                return;
            }
            const active = slide === large;
            const priority = active ? 'high' : 'low';
            const thumb = request(item.thumb, priority);
            const full = active || (preloadFull && !conserveData) ? request(item.full, priority) : null;
            const fallback = (active && initialSrc) || item.preview || item.thumb;

            function displayReady() {
                if (version !== generation || !viewer.open) return;
                const ready = full?.ready ? full : thumb;
                const source = ready.ready ? ready.image.src : fallback;
                if (slide.src !== source) slide.src = source;
            }
            displayReady();
            if (!thumb.ready) thumb.done.then(displayReady);
            if (full && !full.ready) full.done.then(displayReady);
            if (active) {
                Promise.all([thumb.done, full.done]).then(() => {
                    if (version === generation && !thumb.ready && !full.ready) {
                        caption.textContent += item.preview ? ' · Aperçu uniquement' : ' · Photo indisponible';
                    }
                });
            }
        }

        render(large, photo);
        render(slides[0], viewing.length > 1 && viewing[wrap(current - 1)], true);
        render(slides[2], viewing.length > 1 && viewing[wrap(current + 1)], true);
        for (const [direction, slide] of [[-1, previousAlbum], [1, nextAlbum]]) {
            const items = adjacentAlbum(direction);
            render(slide, items !== viewing && items[positions.get(items) ?? 0]);
        }
        if (!conserveData && viewing.length > 3) {
            for (const delta of [2, -2]) request(viewing[wrap(current + delta)].thumb, 'low');
        }
        for (const url of cache.keys()) {
            if (!retained.has(url)) cache.delete(url);
        }
    }

    function navigate(axis, direction) {
        const vertical = axis === 'Y';
        if ((vertical ? albumNames : viewing).length < 2) return cancelDrag();
        const distance = vertical ? stage.clientHeight : stage.clientWidth;
        const offset = drag?.offset ?? 0;
        drag = null;
        if (vertical) {
            viewing = adjacentAlbum(direction);
            showPhoto(positions.get(viewing) ?? 0);
        } else {
            showPhoto(current + direction);
        }
        settle(axis, offset + direction * distance);
    }

    function cancelDrag() {
        if (!drag) return;
        settle(drag.axis, drag.offset);
        drag = null;
    }

    stage.addEventListener('pointerdown', event => {
        if (!event.isPrimary) return cancelDrag();
        if (event.pointerType !== 'touch' || window.visualViewport?.scale > 1) return;
        stage.setPointerCapture(event.pointerId);
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY, offset: 0 };
    });

    function gesture(event) {
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        const x = Math.abs(dx);
        const y = Math.abs(dy);
        if (!drag.axis && Math.max(x, y) >= 9) {
            if (x > y * 1.3 && viewing.length > 1) drag.axis = 'X';
            if (y > x * 1.3 && albumNames.length > 1) drag.axis = 'Y';
        }
        return drag.axis === 'Y' ? dy : dx;
    }

    stage.addEventListener('pointermove', event => {
        if (drag?.id !== event.pointerId) return;
        const delta = gesture(event);
        if (!drag.axis || reducedMotion.matches) return;
        motion?.cancel();
        drag.offset = delta;
        track.style.transform = 'translate' + drag.axis + '(' + delta + 'px)';
    });
    stage.addEventListener('pointerup', event => {
        if (drag?.id !== event.pointerId) return;
        const delta = gesture(event);
        const distance = drag.axis === 'Y' ? stage.clientHeight : stage.clientWidth;
        if (!drag.axis || Math.abs(delta) < Math.min(56, distance * 0.12)) return cancelDrag();
        navigate(drag.axis, delta < 0 ? 1 : -1);
    });
    stage.addEventListener('pointercancel', cancelDrag);
    stage.addEventListener('lostpointercapture', cancelDrag);
    viewer.addEventListener('close', () => {
        if (viewer.open) return;
        generation++;
        drag = null;
        settle('X', 0);
        positions.clear();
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
        if (photo.preview) {
            img.style.backgroundImage = 'url("' + photo.preview + '")';
            img.onload = () => img.style.removeProperty('background-image');
            img.onerror = () => {
                img.onerror = null;
                img.removeAttribute('srcset');
                img.src = photo.preview;
            };
        }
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
            showPhoto(index, img.naturalWidth ? img.currentSrc : null);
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
    steps.forEach(button => button.addEventListener('click', () => navigate('X', Number(button.dataset.step))));
    viewer.addEventListener('keydown', event => {
        const arrows = { ArrowLeft: ['X', -1], ArrowRight: ['X', 1], ArrowUp: ['Y', -1], ArrowDown: ['Y', 1] };
        if (!Object.hasOwn(arrows, event.key)) return;
        event.preventDefault();
        navigate(...arrows[event.key]);
    });
    document.getElementById('close-view').addEventListener('click', () => viewer.close());
    filter('');
})();
