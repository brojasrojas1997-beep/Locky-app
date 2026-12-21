const test=require("node:test");
const assert=require("node:assert/strict");
const {LockyConversation,lockyRelevant}=require("./conversation.js");
test("responde al tema y evita preguntas repetidas",()=>{
  const c=new LockyConversation();
  const a=c.tryReply("Estoy triste por el trabajo");
  assert.match(a,/trabajo/);
  const b=c.tryReply("Mi jefe no me escucha");
  assert.notEqual(a,b);
  assert.match(b,/trabajo|esto|complicado/);
});
test("reconoce emociones negadas y respeta las pausas",()=>{
  const c=new LockyConversation();
  assert.doesNotMatch(c.tryReply("No me siento bien"),/alegra|Qué bueno/);
  assert.match(c.tryReply("No quiero consejos"),/escucho|ritmo|contármelo/);
  assert.match(c.tryReply("Ahora no"),/pausa|aquí|cambiar/);
});
test("descarta respuestas locales fuera de tema o con indicaciones médicas",()=>{
  assert.equal(lockyRelevant("Hoy pinté una acuarela","El idioma es muy flexible."),false);
  assert.equal(lockyRelevant("Hoy pinté una acuarela","Esa acuarela suena bonita."),true);
  assert.equal(lockyRelevant("Estoy triste","Necesitas medicamentos para estar triste."),false);
});
