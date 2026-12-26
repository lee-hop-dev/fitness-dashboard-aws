import cf from 'cloudfront';

// Asks for the site password on every request. The password lives in the
// CloudFront key value store linked to this function, under the key "password".
// Any username works. With no password set, the site stays locked.
async function handler(event) {
  const request = event.request;

  let password;
  try {
    password = await cf.kvs().get('password');
  } catch (err) {
    password = '';
  }
  if (!password) {
    return {
      statusCode: 503,
      statusDescription: 'Service Unavailable',
      headers: { 'cache-control': { value: 'no-store' }, 'content-type': { value: 'text/plain' } },
      body: 'This site is locked until its password is set.',
    };
  }

  const header = request.headers.authorization ? request.headers.authorization.value : '';
  if (header.startsWith('Basic ')) {
    const login = Buffer.from(header.slice(6), 'base64').toString('utf8');
    if (login.slice(login.indexOf(':') + 1) === password) return request;
  }

  return {
    statusCode: 401,
    statusDescription: 'Unauthorized',
    headers: {
      'cache-control': { value: 'no-store' },
      'www-authenticate': { value: 'Basic realm="Training OS", charset="UTF-8"' },
    },
  };
}
