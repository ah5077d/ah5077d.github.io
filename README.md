# Hanna.log

- https://ah5077d.github.io : 포트폴리오 (`portfolio/`)
- https://ah5077d.github.io/blog : [Chirpy](https://github.com/cotes2020/jekyll-theme-chirpy) 테마 기반 블로그

## 글 쓰기

`_posts/YYYY-MM-DD-제목.md` 를 추가하고 push 하면 GitHub Actions가 빌드·배포합니다.

```yaml
---
title: 제목
date: 2026-12-23 10:00:00 +0900      # 미래 시각이면 발행되지 않음
categories: [설계, Backend]           # 첫 칸: 설계 / 트러블슈팅 / 인프라 / 공부
tags: [jpa, transaction]
cover: "SELECT ... FOR UPDATE"        # 선택: 커버 큰 글씨 (없으면 제목)
---
```

- 커버 이미지는 `image:`를 안 쓰면 빌드할 때 자동으로 만들어집니다 (`tools/gen_covers.py`). 색은 첫 카테고리를 따릅니다.
- 코드블록에 파일명을 달려면 블록 바로 아래에 `{: file="WithdrawalService.java" }` 를 씁니다.
- 초안은 `_drafts/` 에 두면 발행되지 않습니다.
