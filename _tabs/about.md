---
# the default layout is 'page'
icon: fas fa-info-circle
order: 4
---

## 안녕하세요, 신한나입니다

한눈에 보고 싶다면 [포트폴리오](https://ah5077d.github.io/)를 먼저 봐 주세요.

**결제·입출금처럼 돈이 움직이는 서비스의 백엔드와 인프라를 만들고 운영해 온 6년차 엔지니어**입니다.
기획부터 설계, 개발, 배포, 장애 대응까지 직접 맡아 왔고, 현재는 개발 리드 역할을 하고 있습니다.

- **돈이 움직이는 흐름 설계** — 원장·잔고 정합성, 멱등성, 다단계 수수료 분배
- **인프라 전 주기** — Terraform으로 EKS 구축, Helm·ArgoCD GitOps, 운영 서비스 AWS 계정 이전·컷오버
- **보안 기본기** — HSM·KMS·FIDO2 경력, 운영 서비스 관리자 TOTP·WAF 적용

## 경력 요약

| 기간 | 역할 | 주요 내용 |
|---|---|---|
| 2025.06 ~ 현재 | 백엔드·인프라, 개발 리드 | 장외거래(OTC) 플랫폼, 입출금 API 서버, 지갑 구독 서비스, EKS·GitOps 인프라 |
| 2023.04 ~ 2024.12 | 풀스택, 앱·서버 개발 리드 | 얼굴인식 기반 디지털자산 지갑 앱, HSM 쿼럼 관리 서버 |
| 2020.12 ~ 2023.04 | 백엔드 | KMS 연동 지갑 서버, HSM 키 관리 서버, FIDO2 인증 서버 |

## 대표 작업

- **다단계 수수료 분배 설계** — 레벨 간 요율 차이만큼 상위에 배분하고, 버림 자투리는 최상위에 몰아 분배 합계가 총수수료와 항상 일치
- **운영 서비스 AWS 계정 이전** — 전용 EKS 클러스터를 Terraform으로 새로 만들고 prod·dev 컷오버 완료
- **운영 서비스 보안 강화** — 관리자 TOTP, WAF, 비밀번호 재설정 1회용 링크 적용

## Stack

| | |
|---|---|
| Backend | Java, Spring Boot, MyBatis, JPA, Node.js(TypeScript) |
| Database | MySQL, MariaDB, PostgreSQL |
| Infra | AWS (EKS, RDS, S3, CloudFront, Route 53, IAM, WAF), Kubernetes, Helm, ArgoCD, Terraform |
| Frontend | React, Next.js, TypeScript |

정보처리기사 · 서일대학교 정보통신공학과

## Projects

- [payment-ledger-demo](https://github.com/ah5077d/payment-ledger-demo) — 출금 원장, 멱등키, 수수료 분배
- [gitops-sample](https://github.com/ah5077d/gitops-sample) — Helm + ArgoCD 배포 구성
- [staking-interest-calc](https://github.com/ah5077d/staking-interest-calc) — 스테이킹 이자 계산

## Contact

- Email: ah5077@kakao.com
- GitHub: [ah5077d](https://github.com/ah5077d)
