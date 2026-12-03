const fs=require('fs');const path=require('path');const {spawnSync}=require('child_process');
const root=path.join(__dirname,'..');const skip=new Set(['node_modules','.git']);const files=[];
function walk(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){if(entry.isDirectory()){if(!skip.has(entry.name))walk(path.join(dir,entry.name));}else if(entry.isFile()&&entry.name.endsWith('.js'))files.push(path.join(dir,entry.name));}}
walk(root);let failed=false;for(const file of files){const result=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});if(result.status!==0){failed=true;process.stderr.write(`${path.relative(root,file)}\n${result.stderr}`);}}
if(failed)process.exit(1);console.log(`Sintaxis correcta: ${files.length} archivos JavaScript revisados.`);
