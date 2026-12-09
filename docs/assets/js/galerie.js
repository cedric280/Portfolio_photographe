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

    function showPhoto(index) {
        current = (index + viewing.length) % viewing.length;
        const photo = viewing[current];
        const version = ++generation;
        large.alt = photo.alt;
        large.src = photo.thumb;
        const hd = new Image();
        hd.src = photo.full;
        hd.decode().then(() => {
            if (generation === version && viewer.open) large.src = photo.full;
        }).catch(() => {}); // La miniature reste disponible en cas de coupure.
        document.getElementById('large-caption').textContent =
            (current + 1) + ' / ' + viewing.length + '  ·  ' + photo.album + ' — ' + photo.title;
        for (const step of steps) step.hidden = viewing.length < 2;
    }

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
            showPhoto(index);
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
        if (album) appendBatch();
        else showGroups();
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
