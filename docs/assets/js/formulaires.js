(() => {
    const $ = id => document.getElementById(id);
    const contact = $('contactForm');
    const review = $('commentForm');
    const stars = [...document.querySelectorAll('.star-btn')];
    let reviewVersion = 0;

    function showStatus(id, text, error = false) {
        const el = $(id);
        el.textContent = text;
        el.dataset.error = String(error);
    }
    function node(tag, className, text) {
        const el = document.createElement(tag);
        el.className = className;
        el.textContent = text;
        return el;
    }
    function card(r) {
        const article = node('article', 'comment-card', '');
        const head = node('div', 'comment-top', '');
        const initials = r.name.trim().split(/\s+/).slice(0, 2).map(word => [...word][0]).join('').toUpperCase();
        const avatar = node('span', 'comment-avatar', initials);
        avatar.setAttribute('aria-hidden', 'true');
        const meta = node('div', 'comment-meta', '');
        meta.append(node('div', 'comment-author', r.name));
        if (r.service) meta.append(node('span', 'comment-service', r.service));
        const date = node('time', 'comment-date', new Date(r.date).toLocaleDateString('fr-FR'));
        date.dateTime = r.date;
        head.append(avatar, meta, date);
        const rating = node('div', 'comment-stars', '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating));
        rating.setAttribute('aria-label', r.rating + ' étoiles sur 5');
        article.append(head, rating, node('p', 'comment-text', r.message));
        return article;
    }
    function render(data) {
        if (!Array.isArray(data.avis) || !Number.isInteger(data.total)) throw new Error('Réponse du studio illisible.');
        const list = $('commentsList');
        list.replaceChildren(...data.avis.map(card));
        if (!data.total) list.append(node('p', 'no-comments', 'Soyez la première personne à laisser un avis.'));
        $('totalComments').textContent = data.total;
        $('avgRating').textContent = data.total ? data.moyenne.toLocaleString('fr-FR', {maximumFractionDigits:1}) : '—';
        $('avgStars').textContent = data.total ? '★'.repeat(Math.round(data.moyenne)) : '';
    }
    async function api(route, options = {}) {
        if (location.protocol === 'file:') throw new Error('Ouvrez le site depuis son serveur pour utiliser les formulaires.');
        let response;
        try { response = await fetch(route, {cache:'no-store', ...options}); }
        catch { throw new Error('Connexion au studio impossible. Réessayez dans un instant.'); }
        const result = await response.json().catch(() => null);
        if (!response.ok || !result) throw new Error(result?.erreur || 'Le service est indisponible. Réessayez dans un instant.');
        return result;
    }
    function markStars() {
        stars.forEach((star, index) => {
            star.classList.toggle('selected', index < Number($('cRating').value));
            star.setAttribute('aria-pressed', String(index + 1 === Number($('cRating').value)));
        });
    }
    stars.forEach(star => {
        star.textContent = '★';
        star.addEventListener('click', () => {
            $('cRating').value = star.dataset.val;
            markStars();
        });
    });
    markStars();
    $('cMessage').addEventListener('input', () => {
        $('charCount').textContent = $('cMessage').value.length;
    });

    function bind(form, status, fields, onSuccess) {
        let lastDraft, key;
        const controls = [...form.elements];
        form.addEventListener('submit', async event => {
            event.preventDefault();
            if (form.dataset.busy === 'true' || !form.reportValidity()) return;
            const data = fields();
            if (form === review && !data.rating) {
                showStatus(status, 'Choisissez une note de 1 à 5 étoiles.', true);
                stars[0].focus();
                return;
            }
            const draft = JSON.stringify(data);
            if (draft !== lastDraft) {
                key = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
                lastDraft = draft;
            }
            form.dataset.busy = 'true';
            controls.forEach(control => { control.disabled = true; });
            showStatus(status, 'Envoi en cours…');
            try {
                const result = await api(form.action, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({...data, cle:key})});
                onSuccess(result);
                form.reset();
                lastDraft = null;
                if (form === review) {
                    markStars();
                    $('charCount').textContent = '0';
                }
            } catch (error) {
                showStatus(status, error.message, true);
            } finally {
                controls.forEach(control => { control.disabled = false; });
                form.dataset.busy = 'false';
            }
        });
    }
    bind(contact, 'contact-status', () => Object.fromEntries(new FormData(contact)), result => {
        if (result.recu !== true) throw new Error('Réception non confirmée. Réessayez.');
        showStatus('contact-status', 'Merci, le studio a bien reçu votre demande.');
    });
    bind(review, 'review-status', () => ({
        name:$('cName').value, service:$('cService').value, rating:Number($('cRating').value), message:$('cMessage').value
    }), result => {
        render(result);
        reviewVersion++;
        showStatus('review-status', 'Merci, votre avis est publié.');
    });
    api('api/avis').then(data => {
        if (!reviewVersion) render(data);
        contact.hidden = false;
        contact.closest('.contact-content').classList.remove('contact-direct');
        $('comments').hidden = false;
        document.querySelectorAll('a[href="#comments"]').forEach(link => { link.hidden = false; });
    }).catch(error => {
        if (!reviewVersion) $('commentsList').replaceChildren(node('p', 'no-comments', error.message));
    });
})();
