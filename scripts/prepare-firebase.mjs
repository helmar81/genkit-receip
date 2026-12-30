import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const rootDir = process.cwd();
const functionsDir = join(rootDir, 'functions');
const serverSrc = join(rootDir, '.svelte-kit', 'output', 'server');
const serverDest = join(functionsDir, 'server');

if (!existsSync(serverSrc)) {
	throw new Error(`Missing SvelteKit server output at ${serverSrc}. Run "vite build" first.`);
}

mkdirSync(functionsDir, { recursive: true });
rmSync(serverDest, { recursive: true, force: true });
cpSync(serverSrc, serverDest, { recursive: true });

for (const optionalFile of ['.env', '.npmrc']) {
	const srcPath = join(rootDir, optionalFile);
	const destPath = join(functionsDir, optionalFile);
	if (existsSync(srcPath)) {
		cpSync(srcPath, destPath);
	}
}

function getInstalledVersion(pkgName, fallbackRange) {
	const pkgPath = join(rootDir, 'node_modules', ...pkgName.split('/'), 'package.json');
	if (existsSync(pkgPath)) {
		return JSON.parse(readFileSync(pkgPath, 'utf8')).version;
	}
	return fallbackRange;
}

const rootPkg = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8'));
const svelteKitVersion = getInstalledVersion(
	'@sveltejs/kit',
	rootPkg.dependencies?.['@sveltejs/kit'] ?? rootPkg.devDependencies?.['@sveltejs/kit']
);
const svelteVersion = getInstalledVersion(
	'svelte',
	rootPkg.dependencies?.svelte ?? rootPkg.devDependencies?.svelte
);

if (!svelteKitVersion || !svelteVersion) {
	throw new Error('Could not find @sveltejs/kit and svelte versions in package.json');
}

const functionsPkgPath = join(functionsDir, 'package.json');
const existingPkg = existsSync(functionsPkgPath)
	? readFileSync(functionsPkgPath, 'utf8')
	: null;

const functionsPkg = {
	name: `${rootPkg.name}-ssr`,
	version: rootPkg.version ?? '0.0.1',
	private: true,
	type: 'module',
	main: 'index.js',
	engines: {
		node: '24'
	},
	imports: rootPkg.imports,
	dependencies: {
		...rootPkg.dependencies,
		'@sveltejs/kit': svelteKitVersion,
		svelte: svelteVersion,
		'firebase-admin': '^11.11.1',
		'firebase-functions': '^6.0.1'
	}
};

const nextPkgJson = `${JSON.stringify(functionsPkg, null, 2)}\n`;
const pkgChanged = existingPkg !== nextPkgJson;
if (pkgChanged) {
	writeFileSync(functionsPkgPath, nextPkgJson);
}

if (pkgChanged || !existsSync(join(functionsDir, 'node_modules'))) {
	execSync('npm install --omit=dev --no-audit', {
		cwd: functionsDir,
		stdio: 'inherit'
	});
}
