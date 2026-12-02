const {app,BrowserWindow,protocol,net}=require('electron');const path=require('node:path');const {pathToFileURL}=require('node:url');
protocol.registerSchemesAsPrivileged([{scheme:'blox',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true}}]);
app.whenReady().then(()=>{
 const root=path.resolve(__dirname,'www');
 protocol.handle('blox',req=>{
  const u=new URL(req.url);let file;
  try{file=path.resolve(root,'.'+decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname))}catch{return new Response('Bad request',{status:400})}
  if(u.hostname!=='studio'||!file.startsWith(root+path.sep))return new Response('Not found',{status:404});
  return net.fetch(pathToFileURL(file).href);
 });
 const win=new BrowserWindow({width:1200,height:800,minWidth:360,minHeight:520,autoHideMenuBar:true,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.webContents.on('will-navigate',(e,url)=>{if(!url.startsWith('blox://studio/'))e.preventDefault()});
 win.loadURL('blox://studio/index.html');
});app.on('window-all-closed',()=>app.quit());
