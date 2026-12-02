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
 local callbacks={}
 return {
  Connect=function(self,fn)
   table.insert(callbacks,fn)
   return {Disconnect=function() local i=table.find(callbacks,fn) if i then table.remove(callbacks,i) end end}
  end,
  Fire=function(self,...) for _,fn in ipairs(table.clone(callbacks)) do fn(...) end end
 }
end
local root={Name="HumanoidRootPart",ClassName="Part",Position=vec(0,3,0),Transparency=0}
function root:IsA(class) return class=="BasePart" or class=="Part" end
local humanoid={WalkSpeed=16,JumpPower=45,UseJumpPower=true}
local character={Name="PreviewCharacter",Parent=workspace,ClassName="Model"}
root.Parent=character
function character:WaitForChild(name)
 if name=="Humanoid" then return humanoid end
 if name=="HumanoidRootPart" then return root end
 error("Objeto de personagem não implementado: "..name)
end
function character:GetDescendants() return {root} end
local player={Name="PreviewPlayer",Character=character,CharacterAdded=signal()}
local players={PlayerAdded=signal(),GetPlayers=function() return {player} end,LocalPlayer=player}
local services={Players=players,Debris={AddItem=function() error("Debris:AddItem indisponível na prévia") end},Workspace=workspace}
game={GetService=function(_,name)
 if not services[name] then error("Serviço não implementado: "..name) end
 return services[name]
end}
local controlled=nil
Blox={control=function(part,speed,jump)
 if type(part)~="table" or part.ClassName~="Part" then error("Blox.control espera uma Part") end
 controlled=part
 humanoid.WalkSpeed=speed or 16
 humanoid.JumpPower=jump or 45
end}
Instance={new=function(class,parent)
 if class~="Part" and class~="Folder" and class~="SpawnLocation" and class~="Model" and class~="WeldConstraint" then
  error("Classe não implementada: "..tostring(class))
 end
 local p={ClassName=class,Name=class,Size=vec(4,1,2),Position=vec(0,0,0),Orientation=vec(0,0,0),Color=Color3.fromRGB(163,162,165),Shape="Block",Anchored=false,CanCollide=true,Transparency=0,Parent=parent}
 p.Destroy=function(self) self.Parent=nil end
 p.IsA=function(self,c) return self.ClassName==c or (c=="BasePart" and (self.ClassName=="Part" or self.ClassName=="SpawnLocation")) end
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
 character.Parent=workspace
 player.CharacterAdded:Fire(character)
 for _,p in ipairs(created) do
  if p.ClassName=="WeldConstraint" and p.Part0==root and p.Part1 and p.Parent then controlled=p.Part1 end
 end
 for _,p in ipairs(created) do
  if (p.ClassName=="Part" or p.ClassName=="SpawnLocation") and inWorld(p) then
   local v,s,c,o=p.Position,p.Size,p.Color,p.Orientation
   emitPart(tostring(p.Name),p.Shape,v.X,v.Y,v.Z,s.X,s.Y,s.Z,c.R,c.G,c.B,o.X,o.Y,o.Z,p==controlled,p.CanCollide~=false,p.Transparency or 0,humanoid.WalkSpeed,humanoid.JumpPower,p.ClassName)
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
   emitPart:(name,shape,x,y,z,sx,sy,sz,r,g,b,rx,ry,rz,controlled,collide,transparency,speed,jump,className)=>{
    if(parts.length>=300)throw Error('Limite de 300 objetos por prévia');
    const n=[x,y,z,sx,sy,sz,r,g,b,rx,ry,rz].map(Number);
    if(!n.every(Number.isFinite))throw Error('Propriedade numérica inválida');
    const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
    const color='#'+n.slice(6,9).map(v=>Math.round(clamp(v,0,1)*255).toString(16).padStart(2,'0')).join('');
    parts.push({name:String(name).slice(0,100),shape:['Block','Ball','Cylinder'].includes(shape)?shape:'Block',pos:n.slice(0,3).map(v=>clamp(v,-10000,10000)),size:n.slice(3,6).map(v=>clamp(v,.1,1000)),color,rot:n.slice(9,12).map(v=>v*Math.PI/180),controlled:controlled===true,collide:collide!==false,opacity:1-clamp(Number(transparency)||0,0,1),speed:clamp(Number(speed)||16,1,60),jump:clamp(Number(jump)||45,1,100),spawn:className==="SpawnLocation"});
   }
  });
  // Compile user source independently so syntax errors have meaningful line numbers.
  state.loadstring(data.source,'GameScript',true);
  const run=state.loadstring(prelude+'\nlocal function __gameScript()\n'+data.source+'\nend\n__gameScript()\nsnapshot()','BloxRuntime',true);
  if(data.mode==='check'){self.postMessage({type:'done',parts:[],checked:true});return}
  await run();
  self.postMessage({type:'done',parts});
 }catch(e){self.postMessage({type:'error',text:String(e?.message||e)})}
 finally{try{state?.destroy()}catch{}}
};