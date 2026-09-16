# VelvetVault Test Credentials

## Authentication
- **Primary auth**: Web3 wallet (MetaMask) via SIWE-style message signing on Sepolia testnet. Requires the MetaMask browser extension — NOT available in automated/preview browsers.
- **Demo login (use this for testing)**: On the Landing page click the button with `data-testid="landing-demo-button"` ("No wallet? Explore with a Demo Wallet"). This calls `POST /api/auth/demo`, which creates a fresh random wallet address + user and returns a JWT. No credentials needed.
- **Age gate**: On first load an 18+ modal appears. Check `data-testid="age-gate-checkbox"` then click `data-testid="age-gate-enter-button"`. Or set localStorage `vv_age=1`.

## Notes
- JWT stored in localStorage as `vv_token`, sent as `Authorization: Bearer <token>`.
- Each demo user starts with 5 ETH, 2500 USDT, 5000 VELVET (VLT). Faucet adds +1 ETH / +1000 VLT.
- No admin account. All users are wallet-based.
