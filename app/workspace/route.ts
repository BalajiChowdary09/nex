import { getChatGPTUser,chatGPTSignInPath } from "../chatgpt-auth";
export const dynamic="force-dynamic";
export async function GET(){
 if(!(await getChatGPTUser())) return new Response(null,{status:302,headers:{Location:chatGPTSignInPath('/workspace'),"Cache-Control":"private, no-store"}});
 return new Response(`
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NEXORA · My dashboard</title><link rel="stylesheet" href="/nexora.css"><link rel="stylesheet" href="/portal.css"/></head><body><div id="root"></div><script src="/personal.js?v=4"></script></body></html>
`,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store"}});}
