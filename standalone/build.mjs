import { build } from 'esbuild';
import { mkdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, 'dist');
mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, 'steam-roulette-standalone.js');

await build({
	entryPoints: [path.join(__dirname, 'entry.tsx')],
	bundle: true,
	format: 'iife',
	platform: 'browser',
	target: ['chrome126'],
	minify: true,
	jsx: 'automatic',
	outfile: outFile,
	nodePaths: [path.join(__dirname, 'node_modules')],
	alias: {
		millennium: path.join(__dirname, 'shims', 'millennium.ts'),
	},
	define: {
		'process.env.NODE_ENV': '"production"',
	},
});

const size = statSync(outFile).size;
console.log(`Built ${outFile} (${(size / 1024).toFixed(1)} KB)`);
