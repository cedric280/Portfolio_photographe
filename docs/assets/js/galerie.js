(() => {
    const photos = window.portfolioPhotos;
    const albums = [...new Set(photos.map(photo => photo.album))];
    const grid = document.getElementById('mosaic');
    const filters = document.getElementById('albums');
    const select = document.getElementById('album-select');
    const more = document.getElementById('more');
    const viewer = document.getElementById('viewer');
    const large = document.getElementById('large-photo');
    const steps = viewer.querySelectorAll('[data-step]');
    const counts = new Map();
    for (const photo of photos) counts.set(photo.album, (counts.get(photo.album) || 0) + 1);
    let visible = [];
    let drawn = 0;
    let current = 0;
    let generation = 0;

    function showPhoto(index) {
        current = (index + visible.length) % visible.length;
        const photo = visible[current];
        const version = ++generation;
        large.alt = photo.alt;
        large.src = photo.thumb;
        const hd = new Image();
        hd.src = photo.full;
        hd.decode().then(() => {
            if (generation === version && viewer.open) large.src = photo.full;
        }).catch(() => {}); // La miniature reste disponible en cas de coupure.
        document.getElementById('large-caption').textContent =
            (current + 1) + ' / ' + visible.length + '  ·  ' + photo.album + ' — ' + photo.title;
        for (const step of steps) step.hidden = visible.length < 2;
    }

    function appendBatch() {
        const end = Math.min(drawn + 24, visible.length);
        const fragment = document.createDocumentFragment();
        while (drawn < end) {
            const index = drawn++;
            const photo = visible[index];
            const link = document.createElement('a');
            link.href = photo.full;
            link.className = 'photo';
            link.setAttribute('aria-label', 'Agrandir « ' + photo.title + ' », ' + photo.album);
            const img = new Image();
            img.decoding = 'async';
            img.loading = index < 3 ? 'eager' : 'lazy';
            img.alt = photo.alt;
            img.src = photo.thumb;
            if (photo.display && index === 0 && visible.length >= 3) {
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
                viewer.showModal();
                showPhoto(index);
            });
            fragment.append(link);
        }
        grid.append(fragment);
        more.hidden = drawn === visible.length;
    }

    function filter(album) {
        visible = album ? photos.filter(photo => photo.album === album) : photos;
        drawn = 0;
        select.value = album;
        filters.querySelectorAll('button').forEach(button => {
            button.setAttribute('aria-pressed', String(button.value === album));
        });
        document.getElementById('collection-title').textContent = album || 'Toutes les photos';
        document.getElementById('photo-count').textContent = visible.length + (visible.length > 1 ? ' photographies' : ' photographie');
        grid.replaceChildren();
        grid.classList.toggle('feature-first', visible.length >= 3);
        appendBatch();
    }

    for (const album of ['', ...albums]) {
        const name = album || 'Toutes les photos';
        const total = album ? counts.get(album) : photos.length;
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
