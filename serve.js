const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
http.createServer((request, response) => {
  const file = request.url.split("?")[0] === "/voice.html" ? "voice.html" : "index.html";
  response.writeHead(200, {"Content-Type":"text/html; charset=utf-8"});
  fs.createReadStream(path.join(__dirname, file)).pipe(response);
}).listen(4173, "127.0.0.1", () => console.log("Locky: http://127.0.0.1:4173"));
