# Math Defenders 3D
Tower defence game for practising math, Year 1 to Year 6.

The game is in `www/`; the Android wrapper is `app/`. 3D models: KayKit by Kay Lousberg (CC0). three.js r128 (MIT).

## Workflow
1. Create a branch, change, push, open a pull request.
2. Merge only when CI passes.
3. Release: run **Manual Deploy** with the build ID (dev, uat or prod).

## One-time setup
- Settings → Secrets and variables → Actions: add `KEYSTORE_B64` (`base64 -w0 mathdefenders.keystore`) and `KEYSTORE_PASSWORD`.
- Settings → Environments: create `dev`, `uat`, `prod`.
- Settings → Pages → Source: **GitHub Actions**.

Never commit the keystore.
