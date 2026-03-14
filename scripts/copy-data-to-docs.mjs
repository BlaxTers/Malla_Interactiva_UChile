import { cp, mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const source = path.join(root, 'data');
const target = path.join(root, 'docs', 'data');

async function exists(pathToCheck) {
    try {
        await stat(pathToCheck);
        return true;
    } catch {
        return false;
    }
}

async function main() {
    const sourceExists = await exists(source);
    if (!sourceExists) {
        console.warn('No existe carpeta data/. Se omite copia a docs/data.');
        return;
    }

    await mkdir(path.dirname(target), { recursive: true });
    await rm(target, { recursive: true, force: true });
    await cp(source, target, { recursive: true, force: true });
    await rm(path.join(target, 'data_bundle.json'), { force: true });

    console.log('Datos copiados: data/ -> docs/data/ (sin data_bundle.json)');
}

main().catch((error) => {
    console.error('Error copiando data a docs:', error);
    process.exit(1);
});
