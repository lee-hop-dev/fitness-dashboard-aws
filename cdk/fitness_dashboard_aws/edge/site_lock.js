import cf from 'cloudfront';
import crypto from 'crypto';

// Lets a request through only with a cookie signed by the unlock Lambda.
// Anyone else gets the PIN screen. The PIN itself is never checked here.
const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Training OS</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0a0b0d;color:#f2f3f5;font:16px/1.5 system-ui,sans-serif}
form{width:280px;text-align:center}h1{margin:0 0 4px;font-size:26px}label{color:#b4b8c0}
input{display:block;width:100%;margin:22px 0 14px;padding:14px 0 14px .5em;border:2px solid #4a4f59;border-radius:14px;background:#14161a;color:inherit;font-size:34px;letter-spacing:.5em;text-align:center}
input:focus{outline:0;border-color:#a3e635}button{width:100%;height:52px;border:0;border-radius:14px;background:#a3e635;color:#10130a;font:600 17px system-ui,sans-serif}p{min-height:3em;margin:14px 0 0;color:#ffb4a8}
</style></head><body><form id="f"><h1>Training OS</h1><label for="pin">Enter your 4-digit PIN</label>
<input id="pin" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" required autofocus><button>Unlock</button><p id="m" role="alert"></p></form><script>
var f=document.getElementById('f'),p=document.getElementById('pin'),m=document.getElementById('m'),busy=false;
function go(){if(busy)return;busy=true;m.textContent='';fetch('/unlock',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({pin:p.value})})
.then(function(r){if(r.ok){location.reload();return}return r.json().then(function(d){m.textContent=d.message;p.value='';p.focus();busy=false})})
.catch(function(){m.textContent='Could not check the PIN. Try again.';busy=false})}
f.addEventListener('submit',function(e){e.preventDefault();go()});p.addEventListener('input',function(){if(/^[0-9]{4}$/.test(p.value))go()});
</script></body></html>`;

async function handler(event) {
  const request = event.request;
  const cookie = request.cookies.tos ? request.cookies.tos.value : '';
  const parts = cookie.split('.');

  if (parts.length === 2 && Number(parts[0]) > Date.now() / 1000) {
    let key = '';
    try {
      key = await cf.kvs().get('session-key');
    } catch (err) {
      key = '';
    }
    if (key && crypto.createHmac('sha256', key).update(parts[0]).digest('hex') === parts[1]) {
      return request;
    }
  }

  const isPage = request.uri.endsWith('/') || request.uri.endsWith('.html');
  return {
    statusCode: 401,
    statusDescription: 'Unauthorized',
    headers: {
      'cache-control': { value: 'no-store' },
      'content-type': { value: isPage ? 'text/html; charset=utf-8' : 'text/plain' },
    },
    body: isPage ? PAGE : 'Locked',
  };
}
