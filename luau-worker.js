// Isolated Luau VM; no game engine or credentials are exposed to scripts.
const prelude = String.raw`
local created = {}
local function vec(x,y,z)
 return {X=x or 0,Y=y or 0,Z=z or 0}
end
Vector3 = {new=vec}
Color3 = {new=function(r,g,b) return {R=r,G=g,B=b} end,
 fromRGB=function(r,g,b) return {R=r/255,G=g/255,B=b/255} end}
Enum = {PartType={Block="Block",Ball="Ball",Cylinder="Cylinder"},
 Material=setmetatable({}, {__index=function(_,k) return k end}),
 CameraMode={LockFirstPerson="LockFirstPerson"}}
workspace = {Name="Workspace",ClassName="Workspace"}
local function signal()
 return {Connect=function(self,fn)
  return {Disconnect=function() end}
 end}
end
local players={PlayerAdded=signal(),GetPlayers=function() return {} end}
local services={Players=players,Debris={AddItem=function() error("Debris:AddItem indisponível na prévia") end},Workspace=workspace}
game={GetService=function(_,name)
 if not services[name] then error("Serviço não implementado: "..name) end
 if name=="Players" then warn("Players: somente configuração; personagens e eventos ainda não são simulados.") end
 return services[name]
end}
Instance={new=function(class,parent)
 if class~="Part" and class~="Folder" and class~="SpawnLocation" and class~="Model" then
  error("Classe não implementada: "..tostring(class))
 end
 local p={ClassName=class,Name=class,Size=vec(4,1,2),Position=vec(0,0,0),Orientation=vec(0,0,0),Color=Color3.fromRGB(163,162,165),Shape="Block",Anchored=false,Parent=parent}
 p.Destroy=function(self) self.Parent=nil end
 table.insert(created,p)
 return p
end}
local function inWorld(p)
 local node=p.Parent
 for i=1,64 do
  if node==workspace then return true end
  if type(node)~="table" then return false end
  node=node.Parent
 end
 return false
end
local function snapshot()
 for _,p in ipairs(created) do
  if (p.ClassName=="Part" or p.ClassName=="SpawnLocation") and inWorld(p) then
   local v,s,c,o=p.Position,p.Size,p.Color,p.Orientation
   emitPart(tostring(p.Name),p.Shape,v.X,v.Y,v.Z,s.X,s.Y,s.Z,c.R,c.G,c.B,o.X,o.Y,o.Z)
  end
 end
end
`;
self.onmessage=async ({data})=>{
 let state;
 try {
  const {LuauState}=await import('https://cdn.jsdelivr.net/npm/luau-web@1.5.1/+esm');
  let parts=[], logs=0;
  const log=(level,...args)=>{if(logs++<100)self.postMessage({type:'log',level,text:args.map(String).join(' ').slice(0,2000)})};
  state=await LuauState.createAsync({
   print:(...a)=>log('info',...a),warn:(...a)=>log('warn',...a),
   emitPart:(name,shape,x,y,z,sx,sy,sz,r,g,b,rx,ry,rz)=>{
    if(parts.length>=300)throw Error('Limite de 300 objetos por prévia');
    const n=[x,y,z,sx,sy,sz,r,g,b,rx,ry,rz].map(Number);
    if(!n.every(Number.isFinite))throw Error('Propriedade numérica inválida');
    const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
    const color='#'+n.slice(6,9).map(v=>Math.round(clamp(v,0,1)*255).toString(16).padStart(2,'0')).join('');
    parts.push({name:String(name).slice(0,100),shape:['Block','Ball','Cylinder'].includes(shape)?shape:'Block',pos:n.slice(0,3).map(v=>clamp(v,-10000,10000)),size:n.slice(3,6).map(v=>clamp(v,.1,1000)),color,rot:n.slice(9,12).map(v=>v*Math.PI/180)});
   }
  });
  // Compile user source independently so syntax errors have meaningful line numbers.
  state.loadstring(data.source,'GameScript',true);
  if(data.mode==='check'){self.postMessage({type:'done',parts:[],checked:true});return}
  const run=state.loadstring(prelude+'\nlocal function __gameScript()\n'+data.source+'\nend\n__gameScript()\nsnapshot()','BloxRuntime',true);
  await run();
  self.postMessage({type:'done',parts});
 }catch(e){self.postMessage({type:'error',text:String(e?.message||e)})}
 finally{try{state?.destroy()}catch{}}
};