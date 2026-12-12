// Página de permiso del conector para agentes de IA. Sin librerías. La sesión solo vive en la
// memoria de la página: no se guarda en el navegador.
(() => {
  const AUTH = 'https://vmeaynhmtmenaphbwyir.supabase.co/auth/v1';
  const KEY = 'sb_publishable_sWkQ5_sxfTYc42wnFEeXzQ_2uCH5yGc';
  const $ = (id) => document.getElementById(id);
  const id = new URLSearchParams(location.search).get('authorization_id') || '';
  let token = '';

  const show = (name) => ['login', 'consent', 'done'].forEach((s) => ($(s).hidden = s !== name));
  const fail = (text) => {
    $('error').textContent = text;
    $('error').hidden = !text;
  };
  const busy = (on) => document.querySelectorAll('button').forEach((b) => (b.disabled = on));

  async function call(method, path, body) {
    const response = await fetch(AUTH + path, {
      method,
      headers: {
        apikey: KEY,
        'content-type': 'application/json',
        ...(token && { authorization: `Bearer ${token}` }),
      },
      body: body && JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error('auth'), { status: response.status });
    return data;
  }

  /** Vuelve al agente. Nunca a algo que no sea una página web segura. */
  function back(url) {
    const target = new URL(url);
    const local = ['localhost', '127.0.0.1'].includes(target.hostname);
    if (target.protocol !== 'https:' && !(local && target.protocol === 'http:')) throw new Error();
    $('return').href = target.href;
    show('done');
    // La app de Alexa del iPhone solo recoge el permiso si la persona toca el enlace.
    if (!/(^|\.)amazon\.(com|co\.jp)$/.test(target.hostname)) location.assign(target.href);
  }

  async function run(action, message) {
    fail('');
    busy(true);
    try {
      await action();
    } catch (error) {
      fail(message(error));
    }
    busy(false);
  }

  // Dentro de otra página alguien podría hacer que aceptaras sin darte cuenta.
  if (window.top !== window.self) return fail('Abre esta página en su propia ventana.');
  if (!/^[\w-]{1,128}$/.test(id)) {
    return fail('Este enlace no es válido. Vuelve al agente y pulsa otra vez «Conectar».');
  }
  show('login');

  $('login').addEventListener('submit', (event) => {
    event.preventDefault();
    run(
      async () => {
        const session = await call('POST', '/token?grant_type=password', {
          email: $('email').value.trim(),
          password: $('password').value,
        });
        token = session.access_token;
        $('password').value = '';
        const details = await call('GET', `/oauth/authorizations/${id}`);
        // Ya lo habías aceptado antes.
        if (details.redirect_url) return back(details.redirect_url);
        $('client').textContent = details.client?.name || 'Un agente sin nombre';
        $('host').textContent = new URL(details.redirect_uri).host;
        show('consent');
      },
      (error) =>
        token
          ? 'Este enlace ha caducado. Vuelve al agente y pulsa otra vez «Conectar».'
          : error.status === 400
            ? 'El email o la contraseña no son correctos.'
            : 'No se ha podido entrar. Inténtalo de nuevo.',
    );
  });

  const decide = (action) =>
    run(
      async () => back((await call('POST', `/oauth/authorizations/${id}/consent`, { action })).redirect_url),
      () => 'No se ha podido terminar. Vuelve al agente y pulsa otra vez «Conectar».',
    );
  $('approve').addEventListener('click', () => decide('approve'));
  $('deny').addEventListener('click', () => decide('deny'));
})();
