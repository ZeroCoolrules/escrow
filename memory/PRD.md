# VelvetVault — PRD

## Original Problem Statement
Web3 dating platform using crypto for payments, part social media like Zora, with a crypto marketplace to buy/sell, a bidding section to purchase virtual time with real humans, a new-age classifieds section, and an adult store.

## User Choices
- Wallet: Real wallet connect — MetaMask + WalletConnect (mobile) on Sepolia testnet
- Login: Wallet-based only (SIWE-style message signing) + Demo Wallet fallback
- AI: Yes (matchmaker, bio writer, streaming concierge, streaming AI match replies)
- Design: "Crypto elegant" — dark obsidian + champagne gold luxury
- Escrow: Real Sepolia smart contract (deploy-ready)

## Architecture
- Backend: FastAPI + MongoDB (motor). UUID string ids. JWT auth via eth-account signature recovery.
- Frontend: React (CRA) + Tailwind + Framer Motion + ethers v6 + @walletconnect/ethereum-provider + react-router.
- AI: emergentintegrations LlmChat (openai/gpt-5.4), EMERGENT_LLM_KEY. SSE streaming for chat + DM.
- Payments/balances SIMULATED in MongoDB. Escrow is REAL on-chain (Sepolia) once deployed.

## Implemented
### 2026-06-16 (MVP)
- 18+ age gate, MetaMask + Demo wallet login
- Dating swipe/match, Social feed (post/like/comment/collect/tip), Time Auctions (bidding),
  Marketplace (list/buy), Classifieds, Adult Store, AI Studio, Messages (AI personalities), Vault
- Tested: iteration_1 100%

### 2026-06-17 (Next Action Items)
- **Creator Payouts**: per-user earnings (credited on tips/collects/sales) + withdraw to wallet with tx hash + payout history
- **Streaming AI**: SSE token-by-token for AI Concierge and DM replies (/ai/chat/stream, /messages/{id}/stream)
- **WalletConnect Mobile**: QR login via @walletconnect/ethereum-provider (Project ID configured)
- **Real Store Inventory**: imported user-provided CSV — 4,627 products / 36 categories, paginated + searchable store
- **On-Chain Escrow (deploy-ready)**: VelvetEscrow.sol (buyer deposit → both confirm → auto-release, or refund).
  Compiled via solc npm (ARM-safe). deploy_escrow.py deploys with web3. Escrow Center UI + Classifieds "Pay via Escrow".
- Tested: iteration_2 & iteration_3 100%

### 2026-06-18 (Next Action Items round 2)
- **Seller Storefronts**: public creator page /creator/:handle with posts/listings/auctions tabs + stats; names link from Feed, Marketplace, Auctions (GET /api/creators/{handle})
- **Withdraw Threshold**: creators enable auto-payout (currency + threshold); earnings auto-withdraw when threshold is hit
- **Escrow in Auctions**: "Secure booking with Escrow" on each auction wires the on-chain escrow flow (graceful pending state)
- Tested: iteration_4 100% (47/47 backend)

### 2026-06-19 (Next Action Items round 3)
- **Store UX**: smaller product cards (up to 6 cols), manufacturer filter + sort (price/name/manufacturer) — GET /api/store/manufacturers, /store sort+manufacturer params
- **Verified Creators**: wallet-signature verification (demo users instant) earns gold checkmark — /api/creators/verify(/nonce); reflected on profile + content
- **Payout Schedule**: auto-payout modes threshold / daily / weekly (time-based, processed on /wallet access + background) 
- **Storefront Follows + Notifications**: follow/unfollow creators; follower fan-out on new post/listing/classified; header bell with unread badge + panel (/api/creators/{h}/follow, /api/notifications)
- Tested: iteration_5 100% (58/58 backend)

## BLOCKED / Needs User Action
- **Escrow deployment**: user provided a wallet ADDRESS (0xe6B5...22CB), not a 64-hex private key, and it's unfunded.
  To go live: provide a throwaway funded (Sepolia ETH) deployer PRIVATE KEY, then run:
  `cd /app/backend && DEPLOYER_PRIVATE_KEY=0x<64hex> python deploy_escrow.py`
  This writes escrow_deployment.json + frontend/src/lib/escrow.json → Escrow Center flips to "live" automatically.

## Backlog
- P1: Atomic balance/earnings updates ($inc conditional) to prevent simulated double-spend
- P2: Split server.py into routers; restrict CORS origins
- P2: Store text index incl. manufacturer; structured SSE error events
- P2: Verify Released/Refunded escrow states against on-chain via tx receipt
