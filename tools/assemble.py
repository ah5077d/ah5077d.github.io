"""블로그 빌드 결과(_site/blog) 위에 첫 화면을 얹는다.

- portfolio/ 를 사이트 첫 화면(_site/)으로 복사
- 블로그가 첫 화면이던 때의 주소를 /blog 아래로 옮겨 주는 페이지 생성
- 예전 블로그 서비스 워커가 첫 화면에 옛 블로그를 띄우지 않도록 해제용 파일 배치
"""
import html
import shutil
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent
SITE, BLOG = ROOT / "_site", ROOT / "_site" / "blog"
URL = "https://ah5077d.github.io"
MOVED = ("posts", "categories", "tags", "archives", "about", "api")

shutil.copytree(ROOT / "portfolio", SITE, dirs_exist_ok=True)

count = 0
for name in MOVED:
    for page in (BLOG / name).rglob("index.html"):
        rel = page.parent.relative_to(BLOG).as_posix()
        to = html.escape(f"/blog/{quote(rel)}/")
        out = SITE / rel / "index.html"
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(
            f'<!doctype html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n<title>주소가 바뀌었습니다</title>\n'
            f'<link rel="canonical" href="{URL}{to}">\n<meta http-equiv="refresh" content="0; url={to}">\n</head>\n'
            f'<body><p>이 글은 <a href="{to}">새 주소</a>로 옮겼습니다.</p></body>\n</html>\n', encoding="utf-8")
        count += 1

# RSS 구독 주소는 그대로 받을 수 있게 둔다
if (BLOG / "feed.xml").exists():
    shutil.copy(BLOG / "feed.xml", SITE / "feed.xml")
if (BLOG / "404.html").exists():
    shutil.copy(BLOG / "404.html", SITE / "404.html")

# 예전 워커는 /sw.min.js 를 다시 받아 본다. 새 내용이 캐시를 비우고 스스로 해제한다
(SITE / "sw.min.js").write_text(
    "self.addEventListener('install',()=>self.skipWaiting());"
    "self.addEventListener('activate',e=>e.waitUntil((async()=>{"
    "await self.registration.unregister();"
    "for(const k of await caches.keys())await caches.delete(k);"
    "for(const c of await self.clients.matchAll({type:'window'}))c.navigate(c.url);"
    "})()));\n", encoding="utf-8")
(SITE / "robots.txt").write_text(f"User-agent: *\nDisallow:\n\nSitemap: {URL}/blog/sitemap.xml\n", encoding="utf-8")
(SITE / ".nojekyll").touch()
if count < 5:
    raise SystemExit(f"이동 페이지가 {count}개뿐입니다. 블로그 빌드 위치를 확인하세요.")
print(f"포트폴리오 배치 완료, 예전 주소 이동 {count}개")
