const test=require("node:test");
const assert=require("node:assert/strict");
const {createServer}=require("./serve");
async function listen(server) {
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  return "http://127.0.0.1:"+server.address().port;
}
test("la sesión en línea es opcional y utiliza la configuración del servidor",async()=>{
  let upstream;
  const server=createServer({key:"test-key",fetcher:async(url,options)=>{
    upstream={url,options};
    return {ok:true,text:async()=>"v=0\\r\\nanswer"};
  }});
  const base=await listen(server);
  try {
    const config=await (await fetch(base+"/voice-config")).json();
    assert.equal(config.realtime,true);
    const denied=await fetch(base+"/realtime",{method:"POST",headers:{"Content-Type":"application/sdp"},body:"v=0"});
    assert.equal(denied.status,403);
    const response=await fetch(base+"/realtime",{method:"POST",
      headers:{Origin:"http://127.0.0.1:4173","Content-Type":"application/sdp"},body:"v=0\\r\\no=test"});
    assert.equal(response.status,200);
    assert.equal(upstream.url,"https://api.openai.com/v1/realtime/calls");
    assert.equal(upstream.options.headers.Authorization,"Bearer test-key");
    assert.equal(JSON.parse(upstream.options.body.get("session")).type,"realtime");
  } finally {server.close();}
});
test("sin clave no se ofrece voz en línea",async()=>{
  const server=createServer({key:"",fetcher:()=>{throw Error("unexpected");}});
  const base=await listen(server);
  try {assert.equal((await (await fetch(base+"/voice-config")).json()).realtime,false);}
  finally {server.close();}
});
