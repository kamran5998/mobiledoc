import {nodeAdapter} from '../src/http.js';
export default async function handler(req,res){
 const origin='https://'+req.headers.host,u=new URL(req.url,origin);
 const route=req.query?.route||u.searchParams.get('route');
 const path=typeof route==='string'?'/'+route:u.pathname;
 if(!/^\/(api\/[a-z]+|(media|evidence|sellphoto)\/[0-9a-f-]{36})$/.test(path)){res.statusCode=404;return res.end()}
 return nodeAdapter(req,res,path,origin);
}
