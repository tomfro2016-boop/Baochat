// Mẫu giao diện HTML cho chatbot con + tài liệu cầu nối (postMessage).
export const BOT_CSP =
  "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; form-action 'none'; base-uri 'none'\">";

export const BOT_TEMPLATE = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
:root{--bg:#fff7ed;--ink:#2b2118;--me:#ea7a3c;--bot:#ffffff}
*{box-sizing:border-box}
body{margin:0;font:16px/1.5 system-ui,sans-serif;background:var(--bg);color:var(--ink);height:100vh;display:flex;flex-direction:column}
header{padding:14px 16px;font-weight:600;border-bottom:1px solid #0001}
#log{flex:1;overflow:auto;padding:16px;display:flex;flex-direction:column;gap:10px}
.m{max-width:80%;padding:10px 14px;border-radius:16px;white-space:pre-wrap;word-break:break-word}
.u{align-self:flex-end;background:var(--me);color:#fff}
.b{align-self:flex-start;background:var(--bot);box-shadow:0 1px 3px #0002}
form{display:flex;gap:8px;padding:12px;border-top:1px solid #0001}
input{flex:1;padding:12px;border-radius:12px;border:1px solid #0003;font:inherit}
button{padding:0 18px;border:0;border-radius:12px;background:var(--me);color:#fff;font:inherit}
</style>
</head>
<body>
<header id="title">Chatbot</header>
<div id="log"></div>
<form id="f"><input id="t" autocomplete="off" placeholder="Nhập tin nhắn..."><button>Gửi</button></form>
<script>
var log = document.getElementById('log');
var typing = null;
function add(cls, text) {
  var d = document.createElement('div');
  d.className = 'm ' + cls;
  d.textContent = text;
  log.appendChild(d);
  log.scrollTop = log.scrollHeight;
  return d;
}
window.addEventListener('message', function (e) {
  var d = e.data || {};
  if (d.baochat === 'init') {
    document.getElementById('title').textContent = (d.bot.emoji || '') + ' ' + d.bot.name;
    log.innerHTML = '';
    if (d.bot.greeting && !d.history.length) add('b', d.bot.greeting);
    d.history.forEach(function (m) { add(m.role === 'user' ? 'u' : 'b', m.content); });
  }
  if (d.baochat === 'typing') {
    if (d.on && !typing) typing = add('b', '...');
    if (!d.on && typing) { typing.remove(); typing = null; }
  }
  if (d.baochat === 'reply') add('b', d.text);
  if (d.baochat === 'error') add('b', 'Lỗi: ' + d.message);
});
document.getElementById('f').addEventListener('submit', function (e) {
  e.preventDefault();
  var i = document.getElementById('t');
  var v = i.value.trim();
  if (!v) return;
  i.value = '';
  add('u', v);
  parent.postMessage({ baochat: 'send', text: v }, '*');
});
parent.postMessage({ baochat: 'ready' }, '*');
</script>
</body>
</html>
`;

export const BOT_BRIDGE_DOC = `// Giao diện HTML nói chuyện với Baochat qua postMessage:

// 1) Báo đã sẵn sàng (Baochat sẽ gửi lại thông tin chatbot và lịch sử):
parent.postMessage({ baochat: 'ready' }, '*');

// 2) Gửi tin nhắn của người dùng:
parent.postMessage({ baochat: 'send', text: 'xin chào' }, '*');

// 3) (tùy chọn) Xóa lịch sử trò chuyện:
parent.postMessage({ baochat: 'clear' }, '*');

// Nhận từ Baochat:
window.addEventListener('message', function (e) {
  var d = e.data;
  // { baochat: 'init', bot: { name, emoji, tagline, intro, greeting, starters }, history: [{ role, content }] }
  // { baochat: 'typing', on: true | false }
  // { baochat: 'reply', text: '...' }
  // { baochat: 'error', message: '...' }
});`;
