// ── Origem do visitante (para o painel saber quem veio de anúncio da Meta) ──
// Guarda a última visita que trouxe informação (UTM, fbclid/gclid ou outro site).
// Visita direta não apaga uma origem anterior, e visita comum não apaga um anúncio:
// quem clicou no anúncio e voltou depois pelo Google ou digitando o endereço
// continua contando como anúncio. Vale 90 dias (o Safari pode apagar antes).
// Fica em três lugares: cookie de .simpp.com.br (assine. e www. enxergam o mesmo),
// localStorage e memória (navegador que bloqueia os outros dois).
const ORIGEM_CHAVE = 'simpp_origem';
const ORIGEM_VALIDADE = 90 * 864e5;
const META = /^(meta|facebook|fb|instagram|ig|an|msg|messenger)$/i;
const PAGO = /^(paid|cpc|ads?|pago|anuncio|paid_social)$/i;
const ORIGEM_PAGA = /_ads$/;
let origemMemoria = null;

function classificarOrigem(o) {
  const src = (o.utm_source || '').toLowerCase();
  const med = (o.utm_medium || '').toLowerCase();
  const ref = (o.referrer || '').toLowerCase();
  if (META.test(src) && PAGO.test(med)) return 'meta_ads';
  if (META.test(src) || o.fbclid || /(^|\.)(facebook|instagram)\.com$|^fb\.me$/.test(ref)) return 'meta_organico';
  if (src === 'google' || o.gclid || /(^|\.)google\./.test(ref)) return PAGO.test(med) || o.gclid ? 'google_ads' : 'google';
  if (src === 'whatsapp' || /whatsapp\.com$|^wa\.me$/.test(ref)) return 'whatsapp';
  if (src) return src.slice(0, 40);
  if (ref) return 'outro_site';
  return 'direto';
}

function lerCookie(nome) {
  try {
    const par = document.cookie.split('; ').find((c) => c.startsWith(nome + '='));
    return par ? decodeURIComponent(par.slice(nome.length + 1)) : '';
  } catch (_) { return ''; }
}

function origemGuardada() {
  const lidas = [origemMemoria];
  try { lidas.push(JSON.parse(lerCookie(ORIGEM_CHAVE) || 'null')); } catch (_) {}
  try { lidas.push(JSON.parse(localStorage.getItem(ORIGEM_CHAVE) || 'null')); } catch (_) {}
  const validas = lidas.filter((o) => o && o.origem && Date.now() - o.em < ORIGEM_VALIDADE);
  // anúncio vale mais que visita comum; entre iguais, a mais recente
  validas.sort((a, b) => (ORIGEM_PAGA.test(b.origem) - ORIGEM_PAGA.test(a.origem)) || b.em - a.em);
  return validas[0] || null;
}

function guardarOrigem(o) {
  origemMemoria = o;
  const texto = JSON.stringify(o);
  try { localStorage.setItem(ORIGEM_CHAVE, texto); } catch (_) {}
  try {
    const dominio = /(^|\.)simpp\.com\.br$/.test(location.hostname) ? '; domain=.simpp.com.br' : '';
    const seguro = location.protocol === 'https:' ? '; secure' : '';
    const resta = Math.max(0, Math.round((o.em + ORIGEM_VALIDADE - Date.now()) / 1000));
    document.cookie = `${ORIGEM_CHAVE}=${encodeURIComponent(texto)}; path=/; max-age=${resta}; samesite=lax${dominio}${seguro}`;
  } catch (_) {}
}

function capturarOrigem() {
  const q = new URLSearchParams(location.search);
  const o = {};
  ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach((k) => {
    const v = q.get(k); if (v) o[k] = v.slice(0, 120);
  });
  if (q.get('fbclid')) o.fbclid = q.get('fbclid').slice(0, 300);
  if (q.get('gclid')) o.gclid = true;
  let ref = '';
  try { ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : ''; } catch (_) {}
  if (ref && !/(^|\.)simpp\.com\.br$/.test(ref)) o.referrer = ref;

  const anterior = origemGuardada();
  let atual = anterior;
  if (Object.keys(o).length) {
    o.origem = classificarOrigem(o);
    o.em = Date.now();
    o.pista = o.utm_source ? 'utm' : o.fbclid || o.gclid ? 'clique' : 'site';
    if (!anterior || !ORIGEM_PAGA.test(anterior.origem) || ORIGEM_PAGA.test(o.origem)) atual = o;
  }
  // regrava também a anterior: leva para o cookie quem só tinha no localStorage
  if (atual) guardarOrigem(atual);
}

function lerOrigem() {
  const o = origemGuardada();
  if (o) return o;
  // Sem parâmetro nenhum, ainda dá para saber que veio da Meta: navegador de dentro
  // do Instagram/Facebook, ou cookie _fbc que o pixel grava quando há clique.
  // Não dá para afirmar que foi anúncio, então entra como Instagram/Facebook.
  if (/Instagram|FBAN|FBAV|FB_IAB/i.test(navigator.userAgent)) return { origem: 'meta_organico', pista: 'navegador' };
  if (lerCookie('_fbc')) return { origem: 'meta_organico', pista: 'cookie_meta' };
  return { origem: 'direto', pista: 'nenhuma' };
}
try { capturarOrigem(); } catch (_) {}

const header = document.getElementById('header');
const menuToggle = document.getElementById('menuToggle');
const mainNav = document.getElementById('mainNav');
const modal = document.getElementById('trialModal');
const modalForm = document.getElementById('modalForm');
const modalSuccess = document.getElementById('modalSuccess');
const firstInput = document.getElementById('inputNome');
const campoConheceu = document.getElementById('campoConheceu');

window.addEventListener('scroll', () => header.classList.toggle('scrolled', scrollY > 20), { passive: true });

menuToggle.addEventListener('click', () => {
  const open = mainNav.classList.toggle('open');
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.innerHTML = `<i class="ti ti-${open ? 'x' : 'menu-2'}"></i>`;
});

mainNav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
  mainNav.classList.remove('open');
  menuToggle.setAttribute('aria-expanded', 'false');
  menuToggle.innerHTML = '<i class="ti ti-menu-2"></i>';
}));

const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.08 });

document.querySelectorAll('.reveal').forEach((element) => observer.observe(element));

// Indicação de parceiro (simpp.com.br/i/CODIGO): fica guardada 30 dias neste
// navegador, para valer mesmo se o corretor só criar a conta outro dia.
const INDICACAO_CHAVE = 'simpp_indicacao';
const INDICACAO_DIAS = 30;
const indicacao = {
  ler() {
    try {
      const v = JSON.parse(localStorage.getItem(INDICACAO_CHAVE) || 'null');
      if (v && v.codigo && v.ate > Date.now()) return v.codigo;
      localStorage.removeItem(INDICACAO_CHAVE);
    } catch {}
    return '';
  },
  gravar(codigo) {
    try { localStorage.setItem(INDICACAO_CHAVE, JSON.stringify({ codigo, ate: Date.now() + INDICACAO_DIAS * 864e5 })); } catch {}
  },
  apagar() { try { localStorage.removeItem(INDICACAO_CHAVE); } catch {} },
};
const campoIndicacao = document.getElementById('inputIndicacao');
const indicacaoLink = (new URLSearchParams(location.search).get('indicacao') || '').trim().toUpperCase().slice(0, 6);
if (indicacaoLink) indicacao.gravar(indicacaoLink);
const indicacaoGuardada = indicacao.ler();
if (campoIndicacao) campoIndicacao.value = indicacaoGuardada;

function openModal() {
  // só pergunta a quem chegou sem nenhuma pista; quem veio marcado vê 4 campos
  campoConheceu.hidden = lerOrigem().origem !== 'direto' || !!campoIndicacao?.value.trim();
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  setTimeout(() => firstInput.focus(), 250);
}

function closeModal() {
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

document.querySelectorAll('[data-open-trial]').forEach((button) => button.addEventListener('click', openModal));
document.querySelector('[data-close-modal]').addEventListener('click', closeModal);
modal.addEventListener('click', (event) => { if (event.target === modal) closeModal(); });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && modal.classList.contains('open')) closeModal(); });
document.querySelectorAll('[data-close-modal-link]').forEach((link) => link.addEventListener('click', closeModal));

document.querySelectorAll('[data-checkout]').forEach((link) => {
  link.addEventListener('click', () => {
    if (typeof window.fbq !== 'undefined') {
      window.fbq('track', 'InitiateCheckout', { currency: 'BRL', value: Number(link.dataset.checkoutValue) || 699.90, content_name: 'Simpp' });
    }
  });
});

document.querySelectorAll('.faq-list details').forEach((detail) => {
  detail.addEventListener('toggle', () => {
    if (!detail.open) return;
    document.querySelectorAll('.faq-list details').forEach((other) => {
      if (other !== detail) other.removeAttribute('open');
    });
  });
});

let sb;
if (window.supabase) {
  const { createClient } = window.supabase;
  sb = createClient(
    'https://qqmfvpubrrdxakowpldv.supabase.co',
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFxbWZ2cHVicnJkeGFrb3dwbGR2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA3NTczMjEsImV4cCI6MjA5NjMzMzMyMX0.XLh29w5Jsq-u27hYfiy_7dOMzm9Ifs9_glvWOoQP6G0'
  );
}

function showError(message) {
  document.getElementById('formErro').textContent = message;
}

async function sendWelcome(userData) {
  try {
    await fetch('https://qoptwkmnyrjatcamrfxd.supabase.co/functions/v1/pipeline-webhook/cd802cba469deea8123985ae35be0ad86867baa37ce1286b', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'novo_cadastro',
        email: userData.email || '',
        nome: userData.nome || '',
        whatsapp: userData.whatsapp || '',
        colaboradores: '', // o formulário não pergunta mais; a automação ainda espera os campos
        apolices: '',
        created_at: new Date().toISOString()
      })
    });
  } catch (error) {
    console.warn('Não foi possível enviar a mensagem de boas-vindas.', error);
  }
}

modalForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const nome = document.getElementById('inputNome').value.trim();
  const email = document.getElementById('inputEmail').value.trim();
  const whatsapp = document.getElementById('inputWhatsapp').value.trim();
  const whatsappDigits = whatsapp.replace(/\D/g, '');
  const senha = document.getElementById('inputSenha').value;
  const origem = lerOrigem();
  const comoConheceu = campoConheceu.hidden ? '' : document.getElementById('inputComoConheceu').value;
  const button = document.getElementById('btnSubmit');
  const buttonText = document.getElementById('btnTxt');
  showError('');

  if (!nome) return showError('Informe seu nome.');
  if (!email || !email.includes('@')) return showError('Informe um e-mail válido.');
  if (whatsappDigits.length < 10 || whatsappDigits.length > 11) return showError('Informe um WhatsApp válido, com DDD.');
  if (senha.length < 6) return showError('A senha precisa ter pelo menos 6 caracteres.');
  if (!sb) return showError('Não foi possível conectar. Atualize a página e tente novamente.');

  button.disabled = true;
  buttonText.textContent = 'Criando sua conta...';

  let codigo = campoIndicacao?.value.trim().toUpperCase() || '';
  if (codigo) {
    const {data: valido, error: falha} = await Promise.resolve(sb.rpc('simpp_codigo_valido', {codigo})).catch(() => ({error:true}));
    // Código guardado de um link antigo que não vale mais (parceiro inativo):
    // segue sem indicação em vez de travar o cadastro.
    if (!valido && !falha && codigo === indicacaoGuardada) { indicacao.apagar(); codigo = ''; }
    else if (!valido || falha) {
      button.disabled = false;
      buttonText.textContent = 'Criar conta grátis';
      return showError(falha ? 'Não foi possível validar a indicação. Tente novamente.' : 'Código de indicação inválido ou inativo. Confira o código.');
    }
  }
  const { data, error } = await sb.auth.signUp({
    email,
    password: senha,
    options: {
      emailRedirectTo: 'https://crm.simpp.com.br/login.html',
      data: {
        full_name: nome, whatsapp,
        ...(codigo ? {codigo_indicacao: codigo} : {}),
        // origem do cadastro (painel admin), detectada automaticamente
        origem: codigo && origem.origem === 'direto' ? 'parceiro' : origem.origem,
        utm_source: origem.utm_source || null, utm_medium: origem.utm_medium || null,
        utm_campaign: origem.utm_campaign || null, utm_content: origem.utm_content || null,
        origem_site: origem.referrer || null,
        origem_pista: origem.pista || null,
        como_conheceu: comoConheceu || null,
        fbclid: typeof origem.fbclid === 'string' ? origem.fbclid : null,
      }
    }
  });

  if (error) {
    button.disabled = false;
    buttonText.textContent = 'Criar conta grátis';
    showError(error.message.includes('already registered') ? 'Este e-mail já está cadastrado. Acesse o Simpp para entrar.' : 'Não foi possível criar sua conta. Tente novamente.');
    return;
  }

  // E-mail que já tem conta: o Supabase não devolve erro, devolve um usuário sem
  // identidades. Não é conta nova, então não conta como teste na Meta.
  if (data && data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    button.disabled = false;
    buttonText.textContent = 'Criar conta grátis';
    showError('Este e-mail já está cadastrado. Acesse o Simpp para entrar.');
    return;
  }

  indicacao.apagar();
  await sb.auth.signOut();
  await sendWelcome({ email, nome, whatsapp });

  if (typeof window.fbq !== 'undefined') {
    window.fbq('track', 'Lead');
    window.fbq('track', 'StartTrial', { currency: 'BRL', value: 0, content_name: 'Trial Simpp' });
  }

  document.getElementById('emailConfirm').textContent = email;
  modalForm.style.display = 'none';
  modalSuccess.style.display = 'block';
});
