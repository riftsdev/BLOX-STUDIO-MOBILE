const fs=require('node:fs');const path=require('node:path');const esbuild=require('esbuild');
async function build(){
 fs.rmSync('www',{recursive:true,force:true});fs.mkdirSync('www/vendor/three',{recursive:true});
 fs.cpSync('node_modules/three/build','www/vendor/three/build',{recursive:true});
 fs.cpSync('node_modules/three/examples/jsm','www/vendor/three/examples/jsm',{recursive:true});
 let html=fs.readFileSync('index.html','utf8').replaceAll('https://cdn.jsdelivr.net/npm/three@0.160.0/','./vendor/three/');
 fs.writeFileSync('www/index.html',html);
 const src=fs.readFileSync('luau-worker.js','utf8').replace('https://cdn.jsdelivr.net/npm/luau-web@1.5.1/+esm','luau-web');
 await esbuild.build({stdin:{contents:src,resolveDir:process.cwd(),sourcefile:'luau-worker.js'},outfile:'www/luau-worker.js',bundle:true,format:'esm',platform:'browser',external:['node:module'],target:'es2022',loader:{'.wasm':'binary'},logLevel:'info'});
}
build().catch(e=>{console.error(e);process.exit(1)});
