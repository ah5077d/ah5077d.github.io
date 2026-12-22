---
title: EKS 업그레이드 중 파드가 줄줄이 Pending에 빠졌던 날
date: 2026-12-22 11:00:00 +0900
categories: [트러블슈팅, Kubernetes]
tags: [eks, kubernetes, arm64, argocd, node-affinity]
cover: "exec format error"
---

운영 중인 EKS 클러스터를 1.33에서 1.34로 올리던 날, 노드그룹을 교체하는 과정에서 파드들이 연달아 뜨지 못했다.
원인은 두 가지가 겹친 것이었고, 그중 하나는 처음에 **정반대로** 짚어서 시간을 더 썼다.

## 상황

- 기존 노드그룹: x86(amd64) 인스턴스
- 업그레이드하면서 새로 만든 노드그룹: Graviton(arm64) 인스턴스
- 새 노드가 준비되기 전에 기존 노드가 먼저 빠지면서, 서비스 파드와 ArgoCD 일부가 갈 곳을 잃었다

## 증상

- 일부 파드는 `CrashLoopBackOff`, 로그에는 `exec /usr/bin/sh: exec format error`
- ArgoCD의 `application-controller`와 `redis`는 `Pending`
- ArgoCD 화면은 계속 `Progressing`인데 리소스 트리에 파드가 안 보임

## 원인 1: CPU 아키텍처 — 처음엔 반대로 봤다

`exec format error`는 이미지와 노드의 CPU 아키텍처가 다를 때 나는 에러다.
처음엔 "이미지는 당연히 amd64고, 새로 만든 arm64 노드가 문제"라고 보고 파드를 amd64 노드로 보내는 `nodeSelector`를 넣었다. 그런데 **amd64 노드에서도 같은 에러**가 났고, 반대로 arm64 노드에서 멀쩡히 도는 파드가 있었다.

그래서 이미지를 직접 확인했다.

```bash
aws ecr batch-get-image --repository-name <repo> \
  --image-ids imageTag=<tag> \
  --query 'images[].imageManifest' --output text | jq '.manifests[].platform'
```

`platform`이 `null`이면 멀티 아키텍처가 아니라 **단일 아키텍처 이미지**라는 뜻이다. 이 경우 config blob을 열어 `architecture` 값을 봐야 한다.
확인해 보니 이미지는 **arm64 전용**이었다. 즉 잘못된 쪽은 새 노드가 아니라 **기존 x86 노드**였다.

> 추측으로 패치하기 전에, 이미지 아키텍처부터 확인했어야 했다.
{: .prompt-warning }

## 원인 2: ArgoCD가 찾는 노드 라벨이 없었다

ArgoCD `application-controller`와 `redis`에는 이런 조건이 걸려 있었다.

```yaml
affinity:
  nodeAffinity:
    requiredDuringSchedulingIgnoredDuringExecution:
      nodeSelectorTerms:
        - matchExpressions:
            - key: NodeGroupType
              operator: In
              values: [compute]
```

`required`는 "이 라벨이 있는 노드가 아니면 절대 안 뜬다"는 뜻이다.
기존 노드에는 `NodeGroupType=compute` 라벨이 있었지만 **새 노드그룹에는 없었다.** 그래서 ArgoCD가 100분 가까이 `Pending`이었다.

ArgoCD가 죽어 있으면 Git에 고친 내용도 클러스터에 반영되지 않는다. 그래서 이걸 가장 먼저 살렸다.

## 해결

1. 새 arm64 노드에 라벨을 바로 붙여서 ArgoCD부터 살렸다
   ```bash
   kubectl label node <node> NodeGroupType=compute
   ```
2. 노드가 교체돼도 라벨이 유지되도록 노드그룹 설정에 넣었다
   ```bash
   aws eks update-nodegroup-config --cluster-name <cluster> \
     --nodegroup-name <arm64-nodegroup> \
     --labels 'addOrUpdateLabels={NodeGroupType=compute}'
   ```
3. 처음에 잘못 넣었던 amd64 `nodeSelector`를 되돌렸다
4. arm64 노드그룹 용량을 늘린 뒤, 쓸 수 없는 x86 노드그룹을 정리했다

## 복구하면서 알게 된 것

- **ArgoCD auto-sync가 켜져 있으면 `kubectl patch`로 넣은 임시 조치가 Git 상태로 되돌아간다.** 긴급 조치를 할 땐 해당 Application의 auto-sync를 잠깐 끄거나, 아예 Git에서 고쳐야 한다.
- ArgoCD 화면만 보지 말고 `kubectl`로 실제 상태를 확인해야 한다. ArgoCD 자체가 죽어 있으면 화면은 아무것도 말해 주지 않는다.

## 다음 업그레이드 체크리스트

- [ ] 기존 노드그룹의 **AMI 타입(아키텍처)과 라벨·taint**를 먼저 확인하고, 새 노드그룹을 똑같이 만든다
- [ ] 배포 중인 **이미지들의 아키텍처**를 확인한다 (단일/멀티 아키텍처)
- [ ] `required` affinity·`nodeSelector`가 참조하는 라벨이 새 노드에도 있는지 본다
- [ ] **새 노드그룹을 먼저 띄우고** Ready·라벨을 확인한 뒤 → 기존 노드 `cordon` → `drain` → 삭제
- [ ] 장기적으로는 이미지를 멀티 아키텍처(`docker buildx --platform linux/amd64,linux/arm64`)로 빌드해서 노드가 섞여도 안전하게

```bash
kubectl get nodes -L kubernetes.io/arch,NodeGroupType   # 노드 아키텍처·라벨 한 번에
```
