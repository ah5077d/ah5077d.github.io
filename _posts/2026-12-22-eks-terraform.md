---
title: Terraform으로 EKS 클러스터 만들기 — 직접 겪은 함정 4가지
date: 2026-12-22 16:30:00 +0900
categories: [인프라, Terraform]
tags: [terraform, eks, irsa, aws, iac]
cover: "terraform apply -target"
---

운영 서비스를 다른 AWS 계정으로 옮기면서 EKS 클러스터를 Terraform으로 새로 만들었다.
기존에 쓰던 Terraform을 바탕으로 하되, 쓰면서 불편했거나 위험했던 부분을 고쳤다.
회사 값을 뺀 코드는 [eks-terraform-sample](https://github.com/ah5077d/eks-terraform-sample)에 있다.

## 무엇을 만드나

- VPC (3 AZ, AZ별 NAT)
- EKS 클러스터 + Graviton 노드그룹
- 애드온: vpc-cni, kube-proxy, coredns, EBS CSI, Pod Identity Agent
- Helm: ALB Controller, Cluster Autoscaler, metrics-server, ArgoCD
- 앱용 네임스페이스·ServiceAccount·IRSA, S3 업로드 버킷, ECR

## 기존 구성에서 바꾼 것

| 항목 | 기존 | 바꾼 것 |
|---|---|---|
| state | 로컬 파일 | S3 + `use_lockfile` 잠금 |
| 클러스터 접근 권한 | aws-auth ConfigMap | EKS Access Entry |
| 애드온 버전 | `most_recent` | 버전 고정 |
| 노드 IAM 역할 | EFS 전체 권한 등 추가 정책 | 기본 3개(WorkerNode, CNI, ECR ReadOnly)만 |
| 앱 권한 | `s3:*`, `secretsmanager:*` 를 모든 리소스에 | 실제 쓰는 버킷 단위로 |
| Cluster Autoscaler | YAML + 전체 리소스 정책 | Helm 차트 + 클러스터 범위 정책 |
| 컨트롤 플레인 로그 | 꺼짐 | audit, authenticator 30일 |
| ArgoCD | 수동 설치, 인터넷 전체 공개 | Helm 설치, 허용 IP만 |

### state를 S3로, 잠금은 use_lockfile

state 파일이 한 사람 노트북에만 있으면 잃어버리거나, 두 사람이 동시에 apply 해서 꼬일 수 있다.
Terraform 1.10부터 S3 백엔드가 자체 잠금(`use_lockfile = true`)을 지원해서, 잠금용 DynamoDB 테이블을 따로 만들 필요가 없다.

```hcl
terraform {
  backend "s3" {
    encrypt      = true
    use_lockfile = true
  }
}
```

### 앱 권한은 "실제로 쓴 것"만

기존 앱 역할에는 S3와 Secrets Manager 전체 권한이 모든 리소스에 걸려 있었다.
줄이고 싶어도 "뭘 쓰는지 모르니 못 줄이는" 상황이었는데, IAM 콘솔의 **Access Advisor(마지막 액세스)** 탭을 보면 그 역할이 실제로 호출한 서비스가 나온다.
여기서 쓴 서비스만 골라서, S3도 **해당 업로드 버킷 단위**로 정책을 다시 만들었다.

### NAT 아웃바운드 IP는 고정

외부 업체나 고객사 시스템에 우리 서버 IP를 화이트리스트로 등록해 두는 경우가 많다.
NAT 게이트웨이를 다시 만들 때 IP가 바뀌면 연동이 전부 끊긴다.
그래서 NAT용 EIP를 VPC 모듈 밖에서 직접 만들고 `external_nat_ip_ids`로 연결했다. NAT를 다시 만들어도 IP는 그대로다.

## 직접 겪은 함정 4가지

### 1. kube-proxy가 늦게 깔리면 노드가 NotReady로 남는다

처음 apply 했을 때 노드가 계속 `NotReady`였다. aws-node 파드 로그는 `Checking for IPAM connectivity`에서 멈춰 있었다.

vpc-cni(aws-node)는 쿠버네티스 서비스 IP로 API 서버에 붙는다. 그 경로를 iptables로 열어 주는 게 kube-proxy다.
그런데 kube-proxy가 노드그룹보다 **늦게** 설치되도록 되어 있어서, 노드가 뜨는 시점엔 aws-node가 API 서버에 닿지 못했다.

```hcl
kube-proxy = {
  addon_version  = var.addon_versions.kube_proxy
  before_compute = true   # vpc-cni 와 함께 노드보다 먼저
}
```

### 2. `-target`은 정책 연결을 따라오지 않는다

EKS 클러스터가 생기기 전에는 kubernetes·helm 프로바이더가 동작하지 않는다. 그래서 1차로 `-target`을 써서 VPC와 EKS만 먼저 만든다.

이때 `-target=module.eks`만 줬더니, 애드온이 참조하는 IRSA **역할 ARN은 만들어졌는데 정책 연결은 빠졌다.**
`-target`은 직접 참조된 리소스만 따라오기 때문이다. 결과적으로 애드온이 권한 없이 떴다.

```bash
terraform plan -out=phase1.tfplan \
  -target=module.vpc -target=module.eks \
  -target=module.vpc_cni_irsa -target=module.ebs_csi_irsa   # IRSA 는 모듈째로
```

### 3. 노드그룹 라벨이 빠지면 파드가 전부 Pending

`required` nodeAffinity는 조건에 맞는 노드가 하나도 없으면 파드를 아예 띄우지 않는다.
예전에 노드그룹을 새로 만들면서 라벨을 빠뜨려 ArgoCD가 100분 가까이 Pending이었던 적이 있다 ([그때 기록]({{ site.baseurl }}/posts/eks-upgrade-pending-pods/)).
그래서 라벨을 노드그룹 정의에 넣어, 노드가 바뀌어도 항상 붙도록 했다.

```hcl
labels = {
  NodeGroupType = "compute"
}
```

### 4. 노드 아키텍처와 이미지 아키텍처

Graviton(arm64) 노드는 같은 성능에 더 싸지만, 이미지가 amd64 전용이면 `exec format error`로 뜨지 않는다.
노드의 `ami_type`을 변수로 빼서, 이미지 빌드 플랫폼과 같이 보도록 했다.

## 실행 순서

1. state 버킷 생성 (한 번만)
2. `terraform init -backend-config=backend.hcl`
3. 1차 apply: VPC + EKS + 애드온용 IRSA (`-target`)
4. 2차 apply: 나머지 전부. plan에서 **"to destroy"가 0인지** 꼭 확인
5. kubeconfig 연결 후 노드·kube-system 파드 확인

## 정리

- Terraform 코드보다 **"무엇을 기본값으로 두지 않을지"** 가 더 중요했다. `most_recent`, 넓은 권한, 공개 엔드포인트 같은 것들
- 실제로 막혔던 지점은 대부분 **설치 순서**였다. 코드에 이유를 주석으로 남겨 두면 다음 사람이 같은 데서 막히지 않는다
