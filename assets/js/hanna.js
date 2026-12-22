/* Hanna.log: 로딩 화면 + 홈 인트로 터미널 */
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 로딩 화면 (세션당 한 번) ---------- */
  function boot() {
    var root = document.documentElement;
    if (!root.classList.contains('hl-boot')) return;
    var el = document.createElement('div');
    el.id = 'hl-loader';
    el.setAttribute('aria-hidden', 'true');
    var pre = document.createElement('pre');
    el.appendChild(pre);
    document.body.appendChild(el);

    var lines = [
      '<span class="ac">hanna.log</span> booting...',
      '[ <span class="ok">ok</span> ] mount /posts',
      '[ <span class="ok">ok</span> ] load theme: terminal',
      '[ <span class="ok">ok</span> ] start java · spring · k8s',
      '<span class="bar">██████████████████</span> 100%'
    ];
    var i = 0;
    function next() {
      if (i < lines.length) {
        pre.innerHTML += (i ? '\n' : '') + lines[i++];
        setTimeout(next, 110);
      } else {
        setTimeout(done, 180);
      }
    }
    function done() {
      el.classList.add('out');
      root.classList.remove('hl-boot');
      setTimeout(function () { el.remove(); }, 400);
    }
    next();
    setTimeout(done, 2500); // 무슨 일이 있어도 2.5초 안에는 닫힘
  }

  /* ---------- 홈 인트로 ---------- */
  function intro() {
    var list = document.getElementById('post-list');
    var path = location.pathname.replace(/index\.html$/, '');
    if (!list || (path !== '/' && path !== '')) return;

    var box = document.createElement('div');
    box.className = 'hl-term';
    box.innerHTML =
      '<div class="hl-term-bar"><i></i><i></i><i></i><span>hanna@log: ~</span></div>' +
      '<div class="hl-term-body"></div>';
    list.parentNode.insertBefore(box, list);
    var body = box.querySelector('.hl-term-body');

    var script = [
      ['p', '$ '], ['c', 'whoami', true], ['n'],
      ['o', '신한나 — Backend & Infra Engineer (6y)'], ['n'],
      ['m', '돈이 움직이는 서비스를 틀리지 않게 만듭니다.'], ['n'], ['n'],
      ['p', '$ '], ['c', 'cat stack.txt', true], ['n'],
      ['o', 'Java · Spring Boot · MySQL · AWS EKS · Helm · ArgoCD'], ['n'], ['n'],
      ['p', '$ '], ['c', 'ls focus/', true], ['n'],
      ['o', 'ledger/  idempotency/  gitops/  security/'], ['n'],
      ['p', '$ ']
    ];

    function span(cls) { var s = document.createElement('span'); s.className = cls; body.appendChild(s); return s; }
    function finish() { var c = document.createElement('span'); c.className = 'hl-cursor'; body.appendChild(c); }

    if (reduce) {
      script.forEach(function (t) { if (t[0] === 'n') body.appendChild(document.createTextNode('\n')); else span(t[0]).textContent = t[1]; });
      finish();
      return;
    }

    var k = 0;
    function step() {
      if (k >= script.length) return finish();
      var t = script[k++];
      if (t[0] === 'n') { body.appendChild(document.createTextNode('\n')); return setTimeout(step, 40); }
      var s = span(t[0]);
      if (!t[2]) { s.textContent = t[1]; return setTimeout(step, 60); }
      var j = 0;
      (function type() {
        s.textContent = t[1].slice(0, ++j);
        if (j < t[1].length) setTimeout(type, 45); else setTimeout(step, 220);
      })();
    }
    var startDelay = document.documentElement.classList.contains('hl-boot') ? 900 : 200;
    setTimeout(step, startDelay);
  }

  /* ---------- 카테고리 색 (카드에 data-cat) ---------- */
  function categories() {
    document.querySelectorAll('#post-list article').forEach(function (a) {
      var c = a.querySelector('.categories');
      if (c) a.setAttribute('data-cat', c.textContent.split(',')[0].trim());
    });
  }

  /* ---------- 글 페이지: 읽기 진행 바 + 작성자 카드 ---------- */
  function postPage() {
    var content = document.querySelector('article .content');
    if (!content || !document.querySelector('article h1[data-toc-skip], article header h1')) return;

    var bar = document.createElement('div');
    bar.id = 'hl-progress';
    document.body.appendChild(bar);
    function update() {
      var rect = content.getBoundingClientRect();
      var total = content.offsetHeight - window.innerHeight;
      var done = Math.min(Math.max(-rect.top, 0), Math.max(total, 1));
      bar.style.width = (total > 0 ? (done / total) * 100 : 100) + '%';
    }
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();

    var avatar = document.querySelector('#avatar img');
    var card = document.createElement('div');
    card.className = 'hl-author';
    card.innerHTML =
      (avatar ? '<img alt="Hanna Shin" src="' + avatar.getAttribute('src') + '">' : '') +
      '<div><div class="name">신한나<small>@ah5077d</small></div>' +
      '<p class="bio">돈이 움직이는 서비스의 백엔드와 인프라를 만드는 6년차 엔지니어 · Java/Spring · AWS EKS · GitOps</p>' +
      '<div class="links"><a href="https://github.com/ah5077d">github</a>' +
      '<a href="mailto:ah5077@kakao.com">email</a><a href="/about/">about</a></div></div>';
    content.parentNode.insertBefore(card, content.nextSibling);
  }

  /* ---------- 댓글(giscus) 색을 현재 모드에 맞춤 ---------- */
  function giscusTheme() {
    function apply() {
      var f = document.querySelector('iframe.giscus-frame');
      if (!f) return false;
      var dark = document.documentElement.getAttribute('data-bs-theme') === 'dark';
      f.contentWindow.postMessage({ giscus: { setConfig: { theme: dark ? 'dark' : 'light' } } }, 'https://giscus.app');
      return true;
    }
    var tries = 0;
    var t = setInterval(function () {
      var f = document.querySelector('iframe.giscus-frame');
      if (f && !f.dataset.hlHooked) {
        f.dataset.hlHooked = '1';
        f.addEventListener('load', function () { setTimeout(apply, 300); });
        setTimeout(apply, 1200);
      }
      if (++tries > 40) clearInterval(t);
    }, 250);
    new MutationObserver(apply).observe(document.documentElement, { attributes: true, attributeFilter: ['data-bs-theme'] });
  }

  function ready(fn) { if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn); }
  ready(function () { boot(); intro(); categories(); postPage(); giscusTheme(); });
})();
