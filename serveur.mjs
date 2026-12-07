import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';

const root = path.dirname(fileURLToPath(import.meta.url));
const data = path.resolve(process.env.PORTFOLIO_DATA_DIR || path.join(root, '.donnees'));
mkdirSync(data, { recursive: true });
const db = new DatabaseSync(path.join(data, 'studio.sqlite'));
db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL');
db.exec('CREATE TABLE IF NOT EXISTS avis (id INTEGER PRIMARY KEY, cle TEXT UNIQUE NOT NULL, name TEXT, service TEXT, rating INTEGER, message TEXT, date TEXT)');
db.exec('CREATE TABLE IF NOT EXISTS contacts (id INTEGER PRIMARY KEY, cle TEXT UNIQUE NOT NULL, name TEXT, email TEXT, phone TEXT, service TEXT, message TEXT, date TEXT)');
const services = { portrait: 'Portrait Studio', wedding: 'Mariage', corporate: 'Événement Corporate', reportage: 'Reportage Photo' };
if (process.argv.includes('--messages')) {
    const messages = db.prepare('SELECT name,email,phone,service,message,date FROM contacts ORDER BY id DESC').all();
    if (!messages.length) console.log('Aucun message reçu.');
    for (const m of messages) {
        console.log('\n' + m.date + ' — ' + m.name + ' · ' + services[m.service]);
        console.log(m.email + (m.phone ? ' · ' + m.phone : '') + '\n' + m.message);
    }
    db.close();
    process.exit(0);
}
function problem(status, message) {
    return Object.assign(new Error(message), { status });
}
function json(res, status, value) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(value));
}
async function readForm(req) {
    if (req.headers['content-type']?.split(';')[0] !== 'application/json') throw problem(415, 'Format de formulaire non reconnu.');
    const chunks = [];
    let bytes = 0;
    for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > 32000) throw problem(413, 'Le message est trop long.');
        chunks.push(chunk);
    }
    let value;
    try { value = JSON.parse(Buffer.concat(chunks).toString()); } catch { throw problem(400, 'Données illisibles.'); }
    if (!value || Array.isArray(value) || typeof value !== 'object') throw problem(400, 'Formulaire invalide.');
    return value;
}
function field(value, max, optional = false) {
    if (typeof value !== 'string' || value.length > max || (!optional && !value.trim())) {
        throw problem(422, 'Vérifiez les champs et la longueur de votre message.');
    }
    return value.trim();
}
const recent = new Map();
const windowMs = 5 * 60000;
setInterval(() => {
    for (const [key, item] of recent) if (item.until <= Date.now()) recent.delete(key);
}, windowMs).unref();
function limit(ip) {
    const old = recent.get(ip);
    const bucket = old?.until > Date.now() ? old : { count: 0, until: Date.now() + windowMs };
    recent.set(ip, bucket);
    if (++bucket.count > 15) throw problem(429, 'Plusieurs demandes ont déjà été reçues. Réessayez dans cinq minutes.');
}
const listReviews = db.prepare('SELECT id,name,service,rating,message,date FROM avis ORDER BY id DESC LIMIT 50');
const stats = db.prepare('SELECT COUNT(*) AS total, AVG(rating) AS moyenne FROM avis');
function reviews() { return { avis: listReviews.all(), ...stats.get() }; }

async function submit(req, res, route) {
    const form = await readForm(req);
    const review = route === '/api/avis';
    const key = field(form.cle, 64);
    if (!/^[a-f0-9-]{32,64}$/i.test(key)) throw problem(422, 'Identifiant d’envoi invalide.');
    const name = field(form.name, review ? 60 : 100);
    const message = field(form.message, review ? 500 : 5000);
    const service = field(form.service, 40, review);
    const table = review ? 'avis' : 'contacts';
    const prior = db.prepare('SELECT id FROM ' + table + ' WHERE cle=?').get(key);
    if (prior) return json(res, 200, review ? reviews() : { recu: true });
    limit(req.socket.remoteAddress);
    const date = new Date().toISOString();
    if (review) {
        if (!Number.isInteger(form.rating) || form.rating < 1 || form.rating > 5 ||
            (service && !Object.values(services).includes(service))) throw problem(422, 'Vérifiez la note et le service.');
        db.prepare('INSERT INTO avis (cle,name,service,rating,message,date) VALUES (?,?,?,?,?,?)').run(key,name,service,form.rating,message,date);
        return json(res, 201, reviews());
    }
    const email = field(form.email, 254);
    const phone = field(form.phone, 40, true);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !Object.hasOwn(services,service)) throw problem(422, 'Vérifiez votre adresse e-mail et le service.');
    db.prepare('INSERT INTO contacts (cle,name,email,phone,service,message,date) VALUES (?,?,?,?,?,?,?)').run(key,name,email,phone,service,message,date);
    return json(res, 201, { recu: true });
}

const types = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webp':'image/webp', '.otf':'font/otf', '.pdf':'application/pdf' };
const server = http.createServer(async (req, res) => {
    try {
        const route = new URL(req.url, 'http://localhost').pathname;
        if (req.method === 'GET' && route === '/api/avis') return json(res, 200, reviews());
        if (req.method === 'POST' && ['/api/contact','/api/avis'].includes(route)) return await submit(req,res,route);
        if (!['GET','HEAD'].includes(req.method)) throw problem(405, 'Méthode indisponible.');
        const resource = route === '/' ? '/index.html' : route;
        if (!['/index.html','/galerie.html','/assets/brand/favicon.svg'].includes(resource) &&
            !/^\/assets\/(?:img|css|js|brand|fonts|galerie)\/[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(resource)) throw problem(404, 'Page introuvable.');
        const mime = types[path.extname(resource)];
        if (!mime) throw problem(404, 'Fichier introuvable.');
        const file = path.join(root, 'docs', resource);
        const info = await stat(file);
        res.writeHead(200, { 'Content-Type':mime, 'Content-Length':info.size, 'X-Content-Type-Options':'nosniff',
            'Cache-Control':resource.endsWith('.webp') ? 'public, max-age=86400' : 'no-cache' });
        if (req.method === 'HEAD') return res.end();
        createReadStream(file).on('error', () => res.destroy()).pipe(res);
    } catch (error) {
        const status = error.status || (error.code === 'ENOENT' ? 404 : 500);
        if (status === 500) console.error(error.code || error.name);
        json(res, status, { erreur: error.status ? error.message : status === 404 ? 'Fichier introuvable.' : 'Le studio est momentanément indisponible.' });
    }
});
server.listen(Number(process.env.PORT || 4187), process.env.HOST || '127.0.0.1', () => {
    const address = server.address();
    console.log('Portfolio disponible sur http://' + address.address + ':' + address.port);
});
