---
title: EKS 업그레이드 중 파드가 줄줄이 Pending에 빠졌을 때
categories: [트러블슈팅, Kubernetes]
tags: [eks, kubernetes, arm64, argocd, node-affinity]
---

<!--
초안입니다. [ ] 부분을 실제 내용으로 채운 뒤
_posts/YYYY-MM-DD-eks-upgrade-pending-pods.md 로 옮기고 date를 넣으면 발행됩니다.
-->

EKS 클러스터를 1.33에서 1.34로 올리는 중에, 새 노드로 옮겨 가던 파드들이 연달아 스케줄되지 못하는 일이 있었다.

## 증상

- 업그레이드 후 여러 파드가 `Pending` 상태로 멈춤
- [어떤 서비스가 영향을 받았는지, 얼마나 지속됐는지]

## 원인 1: CPU 아키텍처 불일치 (arm64 vs amd64)

[노드와 이미지의 아키텍처가 어떻게 어긋났는지 — 예: 새 노드 그룹은 Graviton(arm64)인데 일부 이미지가 amd64 전용]

## 원인 2: ArgoCD affinity가 찾는 노드 라벨이 없음

[ArgoCD 쪽 affinity 규칙이 어떤 라벨을 요구했고, 새 노드에 왜 그 라벨이 없었는지]

## 해결

- [아키텍처 문제를 어떻게 풀었는지 — 예: 멀티 아키텍처 이미지 빌드 / nodeSelector 지정]
- [노드 라벨을 어떻게 맞췄는지 — 예: 노드 그룹 설정에 라벨 추가]

## 다음 업그레이드 체크리스트

- [ ] 새 노드 그룹의 아키텍처와 모든 이미지의 아키텍처가 맞는지
- [ ] affinity·nodeSelector가 참조하는 라벨이 새 노드 그룹에도 있는지
- [ ] [그 밖에 추가한 항목]
