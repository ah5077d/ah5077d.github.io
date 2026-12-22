---
title: 'Helm + ArgoCD로 "배포 = Git 커밋" 만들기'
date: 2026-12-22 15:10:00 +0900
categories: [Infra, Kubernetes]
tags: [gitops, argocd, helm, eks, github-actions]
image:
  path: /assets/img/posts/gitops.png
  alt: GitOps 배포
---

배포를 사람이 `kubectl apply`로 하면 "지금 클러스터에 뭐가 떠 있는지"를 아무도 정확히 모르게 된다.
GitOps는 이걸 뒤집는다. **Git에 적힌 상태가 정답**이고, ArgoCD가 클러스터를 그 상태로 맞춘다.

운영하면서 써 온 방식을 축소판으로 정리했다. 코드는 [gitops-sample](https://github.com/ah5077d/gitops-sample)에 있다.

## 흐름

1. 앱 레포에 push → CI가 테스트하고 이미지를 빌드한다. 태그는 `dev-<커밋 SHA>`
2. 배포 레포의 `values-dev.yaml` 태그를 CI가 커밋한다
3. ArgoCD가 변경을 감지해 dev에 자동 동기화한다
4. prod는 태그 변경을 **PR**로 올리고, 리뷰·머지 후 사람이 동기화한다

## 환경별로 정책을 다르게

| | dev | prod |
|---|---|---|
| 태그 반영 | CI가 바로 커밋 | PR 리뷰 후 머지 |
| 동기화 | 자동 (`prune` + `selfHeal`) | 수동 |
| 리소스 | replica 1, 작게 | HPA, PDB |

`selfHeal`을 켜면 누가 클러스터에서 손으로 값을 바꿔도 ArgoCD가 Git 상태로 되돌린다.
dev는 빠르게, prod는 사람이 한 번 더 보는 구조다.

## latest 태그를 쓰지 않는 이유

`latest`는 무엇이 배포됐는지 알 수 없게 만든다. 롤백도 어렵다.
태그를 커밋 SHA로 고정하면 **배포 이력 = Git 로그**가 되고, 롤백은 태그 커밋을 `git revert` 하는 것으로 끝난다.
그래서 템플릿과 CI 양쪽에서 `latest`를 막아 뒀다.

## 무중단 배포 설정

```yaml
strategy:
  rollingUpdate:
    maxSurge: 1
    maxUnavailable: 0
```

- `maxUnavailable: 0`: 새 파드가 Ready 되기 전엔 기존 파드를 내리지 않는다
- readinessProbe: 준비되기 전에는 트래픽을 받지 않는다
- startupProbe: JVM 기동이 느려도 liveness 때문에 재시작되지 않게 한다
- `preStop` 대기: ALB가 타깃을 빼는 시간을 벌어 준다

## PR마다 검증

GitHub Actions에서 `helm lint`, `helm template` 결과를 `kubeconform`으로 스키마 검사한다.
ArgoCD `Application`도 CRD 스키마로 검사한다. 잘못된 YAML이 main에 들어가면 바로 클러스터로 가기 때문에, 머지 전에 막는 게 중요하다.
