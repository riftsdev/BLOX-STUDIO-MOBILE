const fs=require('node:fs');const path=require('node:path');const esbuild=require('esbuild');

async function testLuau(){
 const assert=require('node:assert/strict');
 const source=fs.readFileSync('luau-worker.js','utf8');
 const prelude=source.split('const prelude = String.raw`')[1]?.split('`')[0];
 assert.ok(prelude,'Luau compatibility prelude missing');
 const {LuauState}=await import('luau-web');
 const cases=[
 {script:'local p=Instance.new("Part"); p.Name="Jogador"; p.Size=Vector3.new(3,3,3); p.Position=Vector3.new(0,3,0); p.Parent=workspace; Blox.control(p,16,45)',name:'Jogador',controlled:true},
 {script:'local p=Instance.new("Part"); p.Name="Static"; p.Parent=workspace',name:'Static',controlled:false},
 {script:'local Players=game:GetService("Players"); for _,player in ipairs(Players:GetPlayers()) do player.CharacterAdded:Connect(function(character) local root=character:WaitForChild("HumanoidRootPart"); local p=Instance.new("Part"); p.Name="Welded"; p.Parent=character; local weld=Instance.new("WeldConstraint"); weld.Part0=root; weld.Part1=p; weld.Parent=p end) end',name:'Welded',controlled:true}
 ];
 for(const c of cases){
  const parts=[];
  const state=await LuauState.createAsync({print:()=>{},warn:()=>{},emitPart:(...args)=>{parts.push(args)}});
  try{
   const fn=state.loadstring(prelude+'\nlocal function __gameScript()\n'+c.script+'\nend\n__gameScript()\nsnapshot()','BloxRuntimeTest',true);
   await fn();
   assert.equal(parts.length,1);
   assert.equal(parts[0][0],c.name);
   assert.equal(parts[0][14],c.controlled);
  }finally{state.destroy()}
 }
 console.log('Luau runtime smoke tests passed (static, control, weld).');
}

async function build(){
 await testLuau();
 fs.rmSync('www',{recursive:true,force:true});fs.mkdirSync('www/vendor/three',{recursive:true});
 fs.cpSync('node_modules/three/build','www/vendor/three/build',{recursive:true});
 fs.cpSync('node_modules/three/examples/jsm','www/vendor/three/examples/jsm',{recursive:true});
 let html=fs.readFileSync('index.html','utf8').replaceAll('https://cdn.jsdelivr.net/npm/three@0.160.0/','./vendor/three/');
 fs.writeFileSync('www/index.html',html);
 const src=fs.readFileSync('luau-worker.js','utf8').replace('https://cdn.jsdelivr.net/npm/luau-web@1.5.1/+esm','luau-web');
 await esbuild.build({stdin:{contents:src,resolveDir:process.cwd(),sourcefile:'luau-worker.js'},outfile:'www/luau-worker.js',bundle:true,format:'esm',platform:'browser',external:['node:module'],target:'es2022',loader:{'.wasm':'binary'},logLevel:'info'});
}
build().catch(e=>{console.error(e);process.exit(1)});
