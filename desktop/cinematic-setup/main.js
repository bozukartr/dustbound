'use strict';
const {app,BrowserWindow,ipcMain,dialog}=require('electron');
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
const product="Frontier's End", def=path.join(process.env.LOCALAPPDATA||app.getPath('home'),'Programs',product);
let win,busy=false,installed;
const game=d=>path.join(d,product+'.exe');
function guard(e){if(!win||e.sender!==win.webContents||e.senderFrame!==win.webContents.mainFrame)throw Error('Invalid sender');}
function destination(d){
 if(typeof d!=='string'||!path.isAbsolute(d)||/[\x00-\x1f"]/.test(d))throw Error('Invalid installation folder.');
 const full=path.resolve(d);if(full===path.parse(full).root)throw Error('Choose a game folder.');
 if(fs.existsSync(full)){let s=fs.lstatSync(full);if(!s.isDirectory()||s.isSymbolicLink()||(fs.readdirSync(full).length&&!(fs.existsSync(game(full))&&fs.existsSync(path.join(full,'Uninstall '+product+'.exe')))))throw Error('Select an empty folder or an existing game installation.');}return full;
}
ipcMain.handle('info',e=>{guard(e);return {version:app.getVersion(),dir:def,lang:app.getLocale()};});
ipcMain.handle('browse',async(e,d)=>{guard(e);if(busy)return null;const r=await dialog.showOpenDialog(win,{defaultPath:typeof d==='string'?path.dirname(d):path.dirname(def),properties:['openDirectory','createDirectory']});if(r.canceled)return null;const f=r.filePaths[0];return path.basename(f).toLowerCase()===product.toLowerCase()?f:path.join(f,product);});
ipcMain.handle('install',async(e,d)=>{
 guard(e);if(busy)throw Error('Installation already running.');d=destination(d);const payload=path.join(process.resourcesPath,'payload.exe');if(!fs.existsSync(payload))throw Error('Missing payload.');busy=true;installed=null;
 try{
  await new Promise((resolve,reject)=>{const child=spawn(payload,['/S','/D='+d],{windowsVerbatimArguments:true,windowsHide:true,stdio:'ignore'});child.once('error',reject);child.once('exit',c=>c===0?resolve():reject(Error('Installation failed: '+c)));});
  if(!fs.existsSync(game(d)))throw Error('Installation location could not be verified. Check the existing installation path.');
  installed=game(d);return true;
 }finally{busy=false;}
});
ipcMain.handle('launch',async e=>{guard(e);if(busy||!installed||!fs.existsSync(installed))throw Error('Game not installed.');await new Promise((resolve,reject)=>{const c=spawn(installed,[],{cwd:path.dirname(installed),detached:true,stdio:'ignore'});c.once('error',reject);c.once('spawn',()=>{c.unref();resolve();});});return true;});
ipcMain.handle('window',(e,a)=>{guard(e);if(a==='min')win.minimize();if(a==='close'&&!busy)win.close();});
if(!app.requestSingleInstanceLock())app.quit();else{
app.on('second-instance',()=>{if(win){win.restore();win.focus();}});
app.whenReady().then(()=>{win=new BrowserWindow({width:1080,height:650,minWidth:940,minHeight:600,frame:false,resizable:true,show:false,backgroundColor:'#141817',webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true,devTools:false}});win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());win.on('close',e=>{if(busy)e.preventDefault();});win.once('ready-to-show',()=>win.show());win.loadFile(path.join(__dirname,'index.html'));});
app.on('window-all-closed',()=>app.quit());}
