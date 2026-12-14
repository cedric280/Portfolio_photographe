import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createReadStream } from 'node:fs';
import { open, copyFile, readdir, readFile, writeFile, rename, unlink, mkdtemp, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';

const [, , folder, albumName] = process.argv;
if (!folder) {
    console.error('Usage : node importer-album.mjs "dossier des photos" "Nom de l’album"');
    process.exit(1);
}
const album = (albumName ?? path.basename(path.resolve(folder))).trim();
if (!album) throw new Error('Donnez un nom à cet album.');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assets = path.join(root, 'docs/assets/galerie');
const catalog = path.join(root, 'docs/assets/js/catalogue.js');
const lockPath = path.join(root, 'docs/assets/js/.import-lock');
const entries = (await readdir(folder, {withFileTypes:true}))
    .filter(e => e.isFile() && /\.(jpe?g|png|webp)$/i.test(e.name))
    .sort((a,b) => a.name.localeCompare(b.name, 'fr', {numeric:true}));
if (!entries.length) throw new Error('Ce dossier ne contient aucune photo JPEG, PNG ou WebP.');
const temp = await mkdtemp(path.join(tmpdir(), 'portfolio-album-'));
let lock;
try {
    lock = await open(lockPath, 'wx');
    const source = (await readFile(catalog, 'utf8')).trim();
    const prefix = 'window.portfolioPhotos = ';
    if (!source.startsWith(prefix) || !source.endsWith(';')) throw new Error('Catalogue illisible.');
    const photos = JSON.parse(source.slice(prefix.length,-1));
    const known = new Set(photos.filter(p => p.album === album).map(p => p.full.split("?")[0]));
    let added = 0;
    for (const entry of entries) {
        const input = path.resolve(folder, entry.name);
        const hash = createHash('sha256');
        for await (const chunk of createReadStream(input)) hash.update(chunk);
        const id = hash.digest('hex').slice(0,32);
        const full = 'assets/galerie/' + id + '-lecture.webp';
        if (known.has(full)) continue;
        const python = process.env.PORTFOLIO_PYTHON || (process.platform === 'win32' ? 'py' : 'python3');
        execFileSync(python, [path.join(root, 'scripts/exporter-photo.py'), input, temp, id], {stdio:'inherit'});
        for (const variant of ['apercu', 'lecture']) {
            const filename = id + '-' + variant + '.webp';
            const dest = path.join(assets, filename);
            await copyFile(path.join(temp,filename), dest + '.part');
            await rename(dest + '.part', dest);
        }
        const title = path.parse(entry.name).name.replace(/[_-]+/g,' ').trim() || 'Photographie';
        const mini = await readFile(path.join(temp, id + '-mini.webp'));
        const preview = 'data:image/webp;base64,' + mini.toString('base64');
        photos.push({album, title, alt:title + ' — ' + album, thumb:'assets/galerie/' + id + '-apercu.webp', full, preview});
        known.add(full);
        added++;
    }
    if (added) {
        const next = path.join(path.dirname(catalog), '.import-catalogue');
        await writeFile(next, prefix + JSON.stringify(photos,null,4) + ';\n');
        await rename(next,catalog);
    }
    console.log(added + ' photo(s) ajoutée(s) à « ' + album + ' ».');
} finally {
    if (lock) {
        await lock.close();
        await unlink(lockPath);
    }
    await rm(temp, {recursive:true, force:true});
}
