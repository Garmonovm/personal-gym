# personal-gym

Personal custom gym program: a small PWA for home workouts — an exercise library (bodyweight, dumbbells, ankle weights, bands), an auto-generated plan from a short quiz or a fully custom one, a rest timer, progress that carries over to the next sessions, and a wishes form. Lives at `gym.garmonov.click`, invite-only (Google sign-in).

**AWS:** CloudFront + S3 (site), Cognito with Google (sign-in), API Gateway HTTP API + Lambda (Python), DynamoDB, S3 (uploads), SES (wish emails), ACM + Route 53. All in Terraform; deployed from GitHub Actions via OIDC.

```
frontend/   React PWA          backend/    Lambda (Python, no deps)
data/       exercise catalog   terraform/  bootstrap/ (run locally) + app/ (CI)
```

Local dev: `python backend/devserver.py` and `cd frontend && npm i && npm run dev`.
