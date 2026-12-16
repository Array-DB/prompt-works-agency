const vscode=require('vscode');
function activate(context){
 const base=()=>{const p=vscode.workspace.getConfiguration('agency').get('port');if(!Number.isInteger(p)||p<1||p>65535)throw Error('Invalid Studio port');return `http://127.0.0.1:${p}`;};
 async function request(path,method='GET',body){const token=await vscode.window.showInputBox({prompt:'Studio session token',password:true,ignoreFocusOut:true});if(!token)return;const r=await fetch(base()+path,{method,redirect:'error',signal:AbortSignal.timeout(10000),headers:{authorization:'Bearer '+token,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok)throw Error('Agency request failed: '+r.status);return r.json();}
 const register=(id,fn)=>context.subscriptions.push(vscode.commands.registerCommand(id,async()=>{try{await fn();}catch(e){vscode.window.showErrorMessage(e.message);}}));
 register('agency.openStudio',()=>vscode.env.openExternal(vscode.Uri.parse(base())));
 register('agency.submitTask',async()=>{const agent=await vscode.window.showInputBox({prompt:'Agent ID',value:'assistant'});if(!agent)return;const objective=await vscode.window.showInputBox({prompt:'Task objective'});if(!objective)return;const job=await request('/tasks','POST',{agent,objective});if(job)vscode.window.showInformationMessage('Agency task: '+job.id);});
 register('agency.taskStatus',async()=>{const id=await vscode.window.showInputBox({prompt:'Task UUID'});if(!id||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))return;const job=await request('/tasks/'+id);if(job){const doc=await vscode.workspace.openTextDocument({language:'json',content:JSON.stringify(job,null,2)});await vscode.window.showTextDocument(doc);}});
}
module.exports={activate};
