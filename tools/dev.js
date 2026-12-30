// Local preview: npm run dev, then open http://localhost:4173
// Rebuilds when a file in src/ changes. Needs only Node, no npm install.
const http = require('http'), fs = require('fs'), path = require('path');
const build = require('./build');
const root = path.join(__dirname, '..'), port = Number(process.env.PORT) || 4173;
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain' };
const rebuild = () => { try { console.log(`Built ${build()} pages.`); } catch (e) { console.error(e); } };
rebuild();
let timer;
if (!process.env.CI) fs.watch(path.join(root, 'src'), () => { clearTimeout(timer); timer = setTimeout(rebuild, 100); });
http.createServer((req, res) => {
  let name;
  try { name = decodeURIComponent(req.url.split('?')[0]); } catch { return res.writeHead(400).end(); }
  if (name.endsWith('/')) name += 'index.html';
  const file = path.join(root, name);
  const hidden = path.relative(root, file).split(path.sep).some((p) => p.startsWith('.'));
  const send = (code, f) => fs.readFile(f, (err, data) => {
    if (err) return code === 200 ? send(404, path.join(root, '404.html')) : res.writeHead(404).end();
    res.writeHead(code, { 'Content-Type': types[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(data);
  });
  hidden ? send(404, path.join(root, '404.html')) : send(200, file);
}).listen(port, '127.0.0.1', () => console.log(`Open http://localhost:${port}`));
