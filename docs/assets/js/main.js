/*=============== HAMBURGER MENU ===============*/
const hamburger  = document.querySelector('.hamburger');
const navMenu2   = document.querySelector('.nav-menu');
const navLinks   = document.querySelectorAll('.nav-link');

if (hamburger && navMenu2) {
    hamburger.addEventListener('click', () => {
        const isOpen = hamburger.classList.toggle('active');
        navMenu2.classList.toggle('active');
        hamburger.setAttribute('aria-expanded', isOpen);
    });

    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            hamburger.classList.remove('active');
            navMenu2.classList.remove('active');
            hamburger.setAttribute('aria-expanded', 'false');
        });
    });
}

/*=============== SCROLL HEADER ===============*/
window.addEventListener('scroll', () => {
    const navbar = document.querySelector('.navbar');
    if (navbar) navbar.classList.toggle('scrolled', window.scrollY >= 50);
}, { passive: true });

/*=============== ACTIVE NAV LINK ON SCROLL ===============*/
const sections = document.querySelectorAll('section[id]');

function updateActiveNav() {
    const scrollY = window.scrollY + 120;
    sections.forEach(section => {
        const top    = section.offsetTop;
        const height = section.offsetHeight;
        const id     = section.getAttribute('id');
        const link   = document.querySelector(`.nav-link[href="#${id}"]`);
        if (link) link.classList.toggle('active', scrollY >= top && scrollY < top + height);
    });
}
window.addEventListener('scroll', updateActiveNav, { passive: true });

/*=============== SCROLL TO TOP ===============*/
const scrollTopBtn = document.getElementById('scrollTop');
if (scrollTopBtn) {
    window.addEventListener('scroll', () => {
        scrollTopBtn.classList.toggle('visible', window.scrollY > 400);
    }, { passive: true });

    scrollTopBtn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });
}

/*=============== TOAST ===============*/
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.className = `toast ${type} show`;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { toast.className = 'toast'; }, 4000);
}

/*=============== THREE.JS — fond de particules fixe ===============*/
let scene, camera, renderer, particles;

function initThreeJS() {
    scene  = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 5;

    const canvas = document.getElementById('three-canvas');
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    createParticles();
    animate();
}

function createParticles() {
    const geometry = new THREE.BufferGeometry();
    const vertices = [];
    for (let i = 0; i < 1000; i++) {
        vertices.push(
            (Math.random() - 0.5) * 20,
            (Math.random() - 0.5) * 20,
            (Math.random() - 0.5) * 20
        );
    }
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    const material = new THREE.PointsMaterial({ color: getComputedStyle(document.documentElement).getPropertyValue('--studio-aqua').trim(), size: 0.05 });
    particles = new THREE.Points(geometry, material);
    scene.add(particles);
}

function animate() {
    requestAnimationFrame(animate);
    if (particles) {
        particles.rotation.x += 0.001;
        particles.rotation.y += 0.002;
    }
    renderer.render(scene, camera);
}

window.addEventListener('load', () => {
    setTimeout(() => {
        if (typeof THREE !== 'undefined') initThreeJS();
    }, 2500);
});

window.addEventListener('resize', () => {
    if (camera && renderer) {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    }
}, { passive: true });

/*=============== PORTFOLIO FILTERS ===============*/
const filterBtns     = document.querySelectorAll('.filter-btn');
const portfolioItems = document.querySelectorAll('.portfolio-item');

filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        filterBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const filter = btn.getAttribute('data-filter');
        portfolioItems.forEach(item => {
            const show = filter === 'all' || item.getAttribute('data-category') === filter;
            item.style.display = show ? 'block' : 'none';
            if (show) item.style.animation = 'fadeInUp 0.5s ease forwards';
        });
    });
});

/*=============== SCROLL REVEAL ===============*/
if (typeof ScrollReveal !== 'undefined') {
    const sr = ScrollReveal({ origin: 'top', distance: '60px', duration: 2000, delay: 200, reset: true });

    sr.reveal('.hero-title',        { delay: 300 });
    sr.reveal('.hero-description',  { delay: 400 });
    sr.reveal('.hero-buttons',      { delay: 500 });
    sr.reveal('.section-title',     { delay: 200 });
    sr.reveal('.section-subtitle',  { delay: 300 });
    sr.reveal('.about-image',       { origin: 'left',   delay: 300 });
    sr.reveal('.about-text',        { origin: 'right',  delay: 300 });
    sr.reveal('.portfolio-item',    { interval: 100,    origin: 'bottom' });
    sr.reveal('.service-card',      { interval: 200,    origin: 'bottom' });
    sr.reveal('.contact-info',      { origin: 'left',   delay: 300 });
    sr.reveal('.contact-form',      { origin: 'right',  delay: 300 });
    sr.reveal('.comments-stats',    { delay: 200 });
    sr.reveal('.comment-form-wrapper', { origin: 'bottom', delay: 300 });
}
