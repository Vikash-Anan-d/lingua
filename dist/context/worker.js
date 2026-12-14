import {loadModel} from './infer.js';
try{
  const detect=await loadModel();
  await detect('hello how are you');
  let lastText,lastResult;
  self.onmessage=async({data:{id,text}})=>{
    try{
      if(lastText!==text){lastResult=await detect(text);lastText=text}
      self.postMessage({id,marks:lastResult});
    }catch{self.postMessage({failed:true})}
  };
  self.postMessage({ready:true});
}catch{self.postMessage({failed:true})}
