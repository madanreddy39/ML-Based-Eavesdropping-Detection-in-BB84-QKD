# Security Policy

## Supported Versions

| Version | Supported |
| --- | --- |
| `main` (latest) | Yes |

## Reporting a Vulnerability

If you discover a security issue in this project, **please do not open a public GitHub issue**.

Instead, report it privately via GitHub Security Advisories (**Security → Advisories → Report a vulnerability**) on the repository, including:
- A clear description of the vulnerability and potential impact
- Steps to reproduce or a minimal proof of concept
- Suggested remediation if available

## Operational Security Notes

- **CORS Configuration**: `backend/app/main.py` restricts browser origins to `localhost` / `127.0.0.1` for local development. Before deploying to a public domain, update `allow_origin_regex` / `allow_origins` to explicitly allow only your production origin.
- **No Hardcoded Secrets**: Never commit API keys, tokens, `.env` files, or private keys (`*.pem`, `*.key`). Use `frontend/.env.example` as a template for local `.env` overrides.
- **Model Serialization**: `joblib.load()` loads the local trusted model in `backend/models/logistic_regression_model.joblib`. Only load model artifacts from trusted sources.
