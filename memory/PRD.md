# VelvetVault — PRD

## Original Problem Statement
Build a Web3 dating platform that uses crypto for payments, part social media like Zora, with a crypto marketplace to buy/sell, a bidding section to purchase virtual time with real humans, a new-age classifieds section, and a store for adults.

## User Choices
- Wallet: Real wallet connect (MetaMask) on a testnet (Sepolia)
- Login: Wallet-based only (SIWE-style message signing)
- AI: Yes (matchmaker, bio writer, concierge, AI match replies)
- Design: "Crypto elegant" — dark obsidian + champagne gold luxury

## Architecture
- Backend: FastAPI + MongoDB (motor). UUID string ids, ISO datetimes. JWT (7d) auth via eth-account signature recovery.
- Frontend: React (CRA) + TailwindCSS + Framer Motion + ethers v6 + react-router.
- AI: emergentintegrations LlmChat, model openai/gpt-5.4, EMERGENT_LLM_KEY.
- Crypto payments are SIMULATED in MongoDB (per-user balances ETH/USDT/VELVET). No real blockchain tx — signing is auth only.

## User Persona
Adults (18+), crypto/Web3 users, creators, and privacy-conscious social users.

## Implemented (2026-06-16)
- 18+ age gate + wallet login (real MetaMask on Sepolia) + Demo Wallet fallback login
- Dating: swipe deck, like/pass, matches, crypto-tip & bid shortcuts
- Social Feed (Zora-style): create post, like, comment, collect (VELVET), tip (ETH)
- Time Auctions: live bidding for virtual time, bid validation, top-bidder tracking
- Crypto Marketplace: listings, category filters, create listing, buy
- Classifieds: verified/escrow listings, create, request-via-escrow
- Adult Store: discreet-shipping products, filters, buy
- AI Studio: matchmaker, bio writer, concierge chat
- Messages: DM with AI-generated match personalities
- Vault: balances, testnet faucet, transactions, orders, profile editor
- Tested: 30/30 backend + 13/13 frontend flows passing (iteration_1)

## Backlog / Next
- P1: Atomic balance updates ($inc conditional) to prevent simulated double-spend
- P1: WalletConnect (mobile) support — needs Reown Project ID from user
- P2: Streaming AI responses (SSE) for concierge/DM
- P2: Graceful AI fallback on LLM errors for matchmaker/bio
- P2: Split server.py into per-domain routers; tighten CORS origins
- P2: Real on-chain payments (testnet ERC-20 / escrow contracts)
