# Contributing

Thank you for your interest in contributing to **Quantum Network Packet Tracer**!

## Development Workflow

1. Fork or branch from `main`:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. Make focused, clean changes.
3. Verify both backend and frontend checks pass before opening a pull request:
   - **Backend tests**:
     ```bash
     cd backend
     pytest tests/test_simulate_api.py -q
     ```
   - **Frontend lint & production build**:
     ```bash
     cd frontend
     npm run lint
     npm run build
     ```
4. Never commit `.env` files, secrets, `node_modules/`, `dist/`, `__pycache__/`, or local databases.

## Code Guidelines

- Keep the local ML model (`backend/models/logistic_regression_model.joblib`) and feature contract (`backend/data/feature_columns.json`) synchronized if retraining.
- Follow existing Python (PEP 8) and React/ESLint conventions.
- Use clear, descriptive commit messages.
