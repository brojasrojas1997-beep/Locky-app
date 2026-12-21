// Short, contextual responses for common conversations in Spanish.
const lockyNormalize = text => String(text).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
const lockySubjects = [
  ["pareja", /\b(pareja|novi[oa]|espos[oa]|marido|ruptura|terminamos|termino conmigo)\b/,
    ["¿Qué pasó entre ustedes?", "¿Qué es lo que más te pesa de esa situación?", "¿Cómo te quedaste después de hablarlo?"]],
  ["familia", /\b(familia|madre|mama|padre|papa|herman[oa]s?|hij[oa]s?)\b/,
    ["¿Qué pasó con tu familia?", "¿Cómo te hizo sentir lo que pasó?", "¿Hay alguien de tu familia con quien puedas hablarlo?"]],
  ["trabajo", /\b(trabaj\w*|jefe|jefa|oficina|empleo|despid\w*|reunion)\b/,
    ["¿Qué fue lo más complicado en el trabajo?", "¿Esto lleva tiempo pasando en el trabajo o fue algo de hoy?", "¿Qué te ayudaría a llevar mejor esa situación en el trabajo?"]],
  ["estudios", /\b(examen\w*|estudi\w*|universidad|colegio|clases|escuela|profesor\w*)\b/,
    ["¿Qué parte de los estudios te preocupa más?", "¿Tienes algo concreto por delante que te esté pesando?", "¿Cómo te ha ido con eso últimamente?"]],
  ["amistad", /\b(amig[oa]s?|amistad|compan\w*)\b/,
    ["¿Qué pasó con esa persona?", "¿Qué te gustaría que entendiera de cómo te sientes?", "¿Cómo te quedaste después de eso?"]],
  ["dinero", /\b(dinero|deuda\w*|pagos?|factura\w*|econom\w*|alquiler|arriendo)\b/,
    ["¿Qué preocupación económica tienes más presente?", "¿Es algo que necesitas resolver pronto?", "¿Qué parte de esto te está resultando más pesada?"]],
  ["descanso", /\b(dorm\w*|insomnio|despiert\w*|descans\w*|pesadilla\w*)\b/,
    ["¿Te cuesta dormirte o te despiertas durante la noche?", "¿Desde cuándo notas que te cuesta descansar?", "¿Qué suele pasarte por la cabeza al acostarte?"]],
  ["perdida", /\b(fallec\w*|murio|muri\w*|perdi a|duelo|funeral)\b/,
    ["¿Te gustaría contarme algo de esa persona?", "¿Cómo han sido estos días para ti?", "¿Qué es lo que más echas de menos?"]]
];
const lockyFeelings = [
  [/\b(ansiedad|ansios\w*|panico|nervios\w*|angustia\w*|miedo|preocup\w*)\b/,
    ["Suena agotador tener tantas cosas rondando a la vez.", "Entiendo que eso te tenga inquieto.", "Debe ser difícil sentir tanta preocupación."],
    ["¿Qué es lo que más te preocupa ahora mismo?", "¿Sabes qué empezó a hacerte sentir así?", "¿Lo notas más en el cuerpo o en tus pensamientos?"]],
  [/\b(triste\w*|deprim\w*|llor\w*|vacio|vacia|desanim\w*|mal|dolor\w*|no (?:estoy|me siento) bien|no tengo ganas de nada)\b/,
    ["Siento que estés pasando por un momento así.", "Parece que esto te está pesando bastante.", "Gracias por contármelo. Suena difícil."],
    ["¿Qué crees que ha influido más en cómo te sientes?", "¿Quieres contarme qué pasó?", "¿Esto viene de hace tiempo o empezó hoy?"]],
  [/\b(cansad\w*|agotad\w*|sin energia|exhaust\w*|no puedo mas)\b/,
    ["Parece que llevas mucho encima.", "Suena a que necesitas un poco de descanso.", "Debe costar seguir cuando te sientes así."],
    ["¿Qué te está quitando más energía?", "¿Has podido descansar algo últimamente?", "¿Esto te pasa desde hace varios días?"]],
  [/\b(sol[oa]s?|soledad|nadie me|aislad\w*)\b/,
    ["Sentirse así de solo puede doler mucho.", "Suena difícil sentir que no tienes con quién hablar.", "Gracias por decirme cómo te sientes."],
    ["¿Cuándo notas más esa sensación?", "¿Hay alguien con quien te sientas a gusto hablando?", "¿Qué te gustaría recibir de los demás ahora?"]],
  [/\b(enoj\w*|rabia|furios\w*|ira|frustr\w*)\b/,
    ["Se nota que esto te ha molestado.", "Suena frustrante pasar por eso.", "Entiendo que necesites sacar ese enfado."],
    ["¿Qué fue lo que más te molestó?", "¿Quieres contarme cómo empezó?", "¿Qué necesitas ahora para bajar un poco la tensión?"]],
  [/\b(dificil|agob\w*|sobrecarg\w*|estres\w*|satur\w*|superad\w*|muchas cosas)\b/,
    ["Suena a que hoy se te juntaron muchas cosas.", "Parece que este día te ha pesado bastante.", "Debe ser difícil llevar todo eso a la vez."],
    ["¿Qué fue lo más difícil del día?", "¿Qué es lo que más te pesa ahora?", "¿Por dónde te gustaría empezar a contármelo?"]],
  [/\b(feliz\w*|alegr\w*|content\w*|tranquil\w*|mejor|genial|bien)\b/,
    ["Me alegra saberlo.", "Qué bueno que hoy te sientas así.", "Me gusta que me cuentes también lo que va bien."],
    ["¿Qué te ha ayudado a sentirte así?", "¿Hubo algún momento especial hoy?", "¿Qué te gustaría recordar de este día?"]]
];
class LockyConversation {
  constructor() { this.reset(); }
  reset() { this.used=new Set(); this.subject=-1; this.lastQuestion=""; this.count=0; }
  pick(options) {
    const available=options.filter(x=>!this.used.has(x));
    const pool=available.length ? available : options;
    const value=pool[this.count%pool.length];this.used.add(value);return value;
  }
  tryReply(raw) {
    const t=lockyNormalize(raw).trim(); if (!t) return null;
    this.count++;
    const subject=lockySubjects.findIndex(([,pattern])=>pattern.test(t));
    if (subject>=0) this.subject=subject;
    const answer=(line,question="")=>{this.lastQuestion=question;return (line+" "+question).trim();};
    if (/\b(solo escuch\w*|solo quiero hablar|solo quiero que me escuches|no quiero consejos|sin consejos)\b/.test(t))
      return answer(this.pick(["Claro. Puedes contarme lo que quieras, a tu ritmo.","Te escucho. Tómate tu tiempo.","Está bien. No hace falta que lo ordenes para contármelo."]));
    if (/^(no se|no lo se|no estoy seguro|no estoy segura|ni idea|no tengo idea)[.!? ]*$/.test(t))
      return answer(this.pick(["Está bien no tenerlo claro todavía.","No pasa nada. Podemos ir poco a poco.","Está bien. A veces cuesta ponerlo en palabras."]),
        this.pick(["¿Qué notas en este momento?","¿Hay algo pequeño que te venga a la mente?","¿Prefieres hacer una pausa un momento?"]));
    if (/^(si|claro|vale|ok|de acuerdo|ajá|aja)[.!? ]*$/.test(t))
      return answer(this.pick(["Te escucho. Cuéntame un poco más.","Claro, tómate tu tiempo.","Bien, seguimos a tu ritmo."]));
    if (/^(no|prefiero que no|ahora no)[.!? ]*$/.test(t))
      return answer(this.pick(["Está bien. Podemos dejarlo aquí por ahora.","Claro. Podemos cambiar de tema si te apetece.","No hay prisa. Podemos hacer una pausa."]));
    if (/\b(como estas|como te sientes|quien eres|que eres)\b/.test(t))
      return answer("Soy Locky, un compañero de conversación. Estoy aquí para escucharte.","¿De qué te gustaría hablar?");
    const negatedPositive=/\bno (?:estoy|me siento|soy) (?:bien|feliz|alegre|tranquil\w*)\b/.test(t);
    const feeling=negatedPositive ? lockyFeelings[1] : lockyFeelings.find(([pattern])=>pattern.test(t));
    if (feeling) {
      const question=subject>=0 ? this.pick(lockySubjects[subject][2]) : this.pick(feeling[2]);
      return answer(this.pick(feeling[1]),question);
    }
    if (subject>=0) return answer(this.pick(["Te escucho.","Cuéntame, estoy prestando atención.","Entiendo. Podemos hablar de eso."]),this.pick(lockySubjects[subject][2]));
    return null;
  }
  fallback() {
    this.count++;
    const questions=this.subject>=0 ? lockySubjects[this.subject][2] :
      ["¿Qué parte de eso te gustaría explorar?","¿Cómo te hizo sentir eso?","¿Puedes contarme un poco más?"];
    const question=this.pick(questions);this.lastQuestion=question;
    return this.pick(["Te escucho.","Podemos ir poco a poco.","Gracias por compartirlo conmigo."])+" "+question;
  }
}
function lockyRelevant(input, output) {
  const clean=lockyNormalize(output).trim();
  if (!clean || clean.length>340 || /\b(diagnost\w*|medicamento\w*|antidepresiv\w*|dosis|recet\w*|curar\w*|suicid\w*|matar\w*)\b/.test(clean)) return false;
  const common=new Set(["estoy","tengo","siento","porque","estaba","hacer","quiero","puedo","sobre","ahora","todos","todo","como","para","este","esta","esto","mucho","algo","digo","dije","donde","quien","cuando","desde","pero","entre","solo","tambien","podria","tiene","hablar","dicho","decir","cada"]);
  const words=t=>lockyNormalize(t).match(/[a-zñ]{5,}/g)||[];
  const keys=words(input).filter(w=>!common.has(w)).map(w=>w.slice(0,5));
  const response=words(clean).map(w=>w.slice(0,5));
  return keys.some(k=>response.includes(k));
}
if (typeof window!=="undefined") {window.LockyConversation=LockyConversation;window.lockyRelevant=lockyRelevant;}
if (typeof module!=="undefined" && module.exports) module.exports={LockyConversation,lockyRelevant};
