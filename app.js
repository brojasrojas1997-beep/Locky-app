const $ = id => document.getElementById(id);
const views = ["inicio", "registro", "respirar", "apoyo"];
let timer = null;
function stopBreathing() {
  if (timer !== null) clearInterval(timer);
  timer = null;
  $("breath-circle").className = "breath-circle";
  $("breath-text").textContent = "Preparado";
  $("breath-count").textContent = "A tu propio ritmo.";
  $("breath-start").textContent = "Comenzar";
}
function show(view) {
  if (!views.includes(view)) return;
  if (view !== "respirar") stopBreathing();
  views.forEach(name => { $(name).hidden = name !== view; });
  document.querySelectorAll(".nav").forEach(button => {
    const active = button.dataset.view === view;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  const heading = {inicio:"Hola, qué bueno verte.",registro:"Tu registro emocional",respirar:"Una pausa para ti",apoyo:"Buscar apoyo"};
  document.querySelector("h1").textContent = heading[view];
  history.replaceState(null, "", "#" + view);
  window.scrollTo(0, 0);
}
document.querySelectorAll("[data-view], [data-go]").forEach(button => button.addEventListener("click", () => show(button.dataset.view || button.dataset.go)));
document.querySelector(".brand").addEventListener("click", event => { event.preventDefault(); show("inicio"); });
$("focus-chat").addEventListener("click", () => { document.querySelector(".chat").scrollIntoView({behavior:"smooth"}); $("chat-input").focus({preventScroll:true}); });
$("date").textContent = new Intl.DateTimeFormat("es", {weekday:"long", day:"numeric", month:"long"}).format(new Date());
const moodList = ["😌 En calma", "🙂 Bien", "😐 Neutral", "😔 Triste", "😟 Ansioso", "😣 Abrumado"];
moodList.forEach((mood, index) => {
  const label = document.createElement("label");
  const radio = document.createElement("input");
  radio.type = "radio"; radio.name = "mood"; radio.value = mood; radio.required = true;
  label.append(radio, " " + mood); $("moods").append(label);
});
const storageKey = "locky.moods.v1";
let entries = [];
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
  if (Array.isArray(saved)) entries = saved.filter(item => item && typeof item.mood === "string" && typeof item.date === "string" && typeof item.note === "string");
} catch { $("saved").textContent = "No se pudieron leer los registros guardados."; }
function persist() {
  try { localStorage.setItem(storageKey, JSON.stringify(entries)); return true; }
  catch { $("saved").textContent = "No se pudo guardar en este navegador."; return false; }
}
function renderHistory() {
  $("history").replaceChildren();
  if (!entries.length) { $("history").textContent = "Todavía no tienes registros."; return; }
  entries.forEach(entry => {
    const row = document.createElement("div"); row.className = "entry";
    const title = document.createElement("b");
    const date = new Date(entry.date);
    title.textContent = entry.mood + " · " + (Number.isNaN(date.getTime()) ? "Fecha desconocida" : date.toLocaleString("es"));
    row.append(title);
    if (entry.note) { const note = document.createElement("div"); note.textContent = entry.note; row.append(note); }
    $("history").append(row);
  });
}
$("mood-form").addEventListener("submit", event => {
  event.preventDefault();
  const mood = new FormData(event.currentTarget).get("mood");
  if (!mood) return;
  entries.unshift({mood, note:$("note").value.trim(), date:new Date().toISOString()});
  if (persist()) { $("saved").textContent = "Registro guardado."; event.currentTarget.reset(); }
  else entries.shift();
  renderHistory();
});
$("clear").addEventListener("click", () => {
  if (!entries.length || !confirm("¿Quieres borrar todos tus registros de este navegador?")) return;
  const previous = entries; entries = [];
  if (persist()) $("saved").textContent = "Registros borrados.";
  else entries = previous;
  renderHistory();
});
function message(text, user = false) {
  const bubble = document.createElement("div"); bubble.className = "bubble" + (user ? " user" : "");
  bubble.textContent = text; $("messages").append(bubble); $("messages").scrollTop = $("messages").scrollHeight;
}
function reply(text) {
  const t = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/suicid|matarme|hacerme dano|quitarme la vida|no quiero vivir|autolesion/.test(t))
    return "Siento que estés pasando por esto. Si podrías hacerte daño pronto, llama a emergencias de tu país o ve a urgencias. Si puedes, contacta ahora a alguien de confianza y quédate con esa persona. En «Buscar apoyo» encontrarás recursos humanos.";
  if (/ansios|ansiedad|panico|nervios|estres/.test(t))
    return "Suena difícil sentir tanta inquietud. Si te sirve, apoya los pies en el suelo y observa lo que te rodea. También puedes probar la pausa de «Respirar». ¿Qué está pasando ahora?";
  if (/triste|deprim|llor|vacio|solo|sola/.test(t))
    return "Gracias por contármelo. Lo que sientes merece atención. ¿Hay alguien de confianza con quien puedas hablar hoy? Si quieres, puedes escribir una nota en tu registro.";
  if (/cansad|agotad|dormir|insomnio/.test(t))
    return "Parece que necesitas descanso. Quizá puedas elegir una tarea pequeña y darte permiso para hacer una pausa. ¿Qué te ayudaría a descansar un poco?";
  if (/bien|feliz|alegr|calma/.test(t))
    return "Me alegra que tengas ese momento. Si quieres, anota qué te ayudó a sentirte así en tu registro.";
  return "Gracias por compartirlo conmigo. Podemos ir despacio. ¿Qué emoción se acerca más a lo que estás sintiendo ahora?";
}
$("chat-form").addEventListener("submit", event => {
  event.preventDefault();
  const text = $("chat-input").value.trim();
  if (!text) return;
  message(text, true); $("chat-input").value = ""; message(reply(text));
});
$("breath-start").addEventListener("click", () => {
  if (timer !== null) { stopBreathing(); return; }
  let elapsed = 0;
  function phase() {
    const inhale = elapsed % 8 < 4;
    $("breath-circle").className = "breath-circle " + (inhale ? "inhale" : "exhale");
    $("breath-text").textContent = inhale ? "Inhala" : "Exhala";
    $("breath-count").textContent = "Respira con suavidad · " + (4 - elapsed % 4) + " s";
    elapsed++;
  }
  phase(); timer = setInterval(phase, 1000); $("breath-start").textContent = "Detener";
});
renderHistory();
show(views.includes(location.hash.slice(1)) ? location.hash.slice(1) : "inicio");

