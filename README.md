# SAFECRYPTOProof – Mainnet Forensics + Live Monitor + Replay (Education Edition)

A production-ready educational blockchain monitoring platform that demonstrates transaction flows (approvals, revokes, permits, transfers) in real time with full calldata and log decoding, admin history in Postgres, and a replayable timeline.

## 🛡️ Safety Guarantees

**This application CANNOT drain wallets or initiate harmful blockchain actions.**

| Guarantee | How |
|---|---|
| No transactions sent | WalletConnect strict allowlist blocks `eth_sendTransaction`, `eth_signTransaction`, `wallet_sendCalls` |
| No approve/permit initiation | App never constructs approve/transfer/permit calldata for WC requests |
| Typed data locked | `eth_signTypedData_v4` only accepts server-generated `EducationAttestation` schema — no token/spender/value/deadline fields |
| SIWE only | `personal_sign` restricted to server-issued SIWE nonces |
| Monitoring only | All on-chain data is read from public blockchain; never writes |
| Security logging | Any blocked method attempt is logged as `SECURITY_BLOCKED` in the database |
| Attack examples are static | "Dangerous payload" examples in the Attack vs Safe Lab are redacted/non-functional |

## Architecture

```
┌─────────────┐     ┌──────────────┐     ┌──────────┐
│  Next.js App │◄───►│  WS Server   │◄────│  Worker  │
│  (UI + API)  │     │  (port 3001) │     │ (monitor)│
└──────┬───────┘     └──────────────┘     └─────┬────┘
       │                                        │
       └──────────────┬─────────────────────────┘
                      ▼
               ┌──────────────┐     ┌──────────────────┐
               │   Postgres   │     │  Ethereum RPC     │
               │   (Prisma)   │     │  (HTTP + WS opt.) │
               └──────────────┘     └──────────────────┘
```

- **Web App**: Next.js 14+ App Router with UI pages and API routes
- **Worker**: Polls blocks for watched addresses, decodes transactions, writes to DB, publishes to WS
- **WS Server**: Accepts client subscriptions by session slug, relays worker events in real time
- **Postgres**: Stores sessions, events, transactions, decoded payloads, spender labels, reports

## Prerequisites

- Node.js 18+
- Docker & Docker Compose (for Postgres)
- An Ethereum RPC endpoint (Alchemy, Infura, or any)
- WalletConnect Project ID (free at [cloud.walletconnect.com](https://cloud.walletconnect.com))

## Quick Start

### 1. Clone & Install

```bash
cd safecryptoproof
npm install
```

### 2. Environment

```bash
cp .env.example .env
```

Edit `.env`:

```env
DATABASE_URL="postgresql://safecrypto:safecrypto@localhost:5432/safecryptoproof"
NEXT_PUBLIC_RPC_HTTP_URL_MAINNET="https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY"
NEXT_PUBLIC_RPC_WS_URL_MAINNET="wss://eth-mainnet.g.alchemy.com/v2/YOUR_KEY"  # optional
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID="YOUR_WC_PROJECT_ID"
ADMIN_USERNAME="admin"
ADMIN_PASSWORD="changeme-in-production"
SESSION_SECRET="random-32-char-secret-change-this"
NEXT_PUBLIC_APP_BASE_URL="http://localhost:3000"
NEXT_PUBLIC_WS_URL="ws://localhost:3001"
WS_PORT=3001
WORKER_PUBLISH_SECRET="dev-secret"
```

### 3. Start Postgres

```bash
docker-compose up -d
```

### 4. Database Setup

```bash
npx prisma generate
npx prisma db push
npx tsx prisma/seed.ts
```

### 5. Start All Services

Option A — All at once (requires `concurrently`):
```bash
npm run dev:all
```

Option B — Separate terminals:
```bash
# Terminal 1: Web app
npm run dev

# Terminal 2: WebSocket server
npm run ws-server

# Terminal 3: Worker
npm run worker
```

## Usage Walkthrough

### Step 1: Create a Session (Admin)
1. Go to `http://localhost:3000/admin`
2. Login with ADMIN_USERNAME / ADMIN_PASSWORD
3. Click "Create Session", enter a title
4. System generates a public URL + QR code

### Step 2: Share QR with Students
- Students scan the QR → opens `/s/{slug}` public session page
- Or share the URL directly

### Step 3: Click "Next" (WalletConnect)
1. On the public session page, click the "Next" button
2. WalletConnect modal opens — connect a wallet (MetaMask, Rainbow, etc.)
3. App sends SAFE requests only:
   - `eth_chainId` → displays chain
   - `eth_accounts` → displays address
4. All requests + responses shown in the **Live Payload Panel** with raw JSON

### Step 4: SIWE Sign-In (Optional)
- Click "Sign In with Ethereum"
- Server issues a nonce, wallet signs the SIWE message via `personal_sign`
- Off-chain signature only — no blockchain transaction

### Step 5: Education Attestation (Optional)
- Click "Sign Attestation"
- Server generates `EducationAttestation` EIP-712 typed data
- Wallet signs via `eth_signTypedData_v4`
- Server validates exact schema match — no dangerous fields possible

### Step 6: Set Watched Address & Start Monitoring
- Admin sets the connected wallet address as "watched"
- Worker begins monitoring that address for on-chain activity

### Step 7: Perform External Transactions
In a **separate** wallet/dApp (not this app):
- Approve a small token amount on Uniswap, 1inch, etc.
- Revoke an approval via revoke.cash
- Any ERC-20 transfer involving the watched address

### Step 8: Watch Live Monitoring
Back in the session page:
- **Pending** → **Mined** → **Confirmed** progression
- Decoded calldata: selector, spender, amount, MAX_UINT256 warnings
- Event logs: Approval / Transfer decoded with addresses and values
- Risk score updates in real time

### Step 9: Replay & Export
- Admin session detail page → Replay tab: scrub through timeline
- Export tab: generate JSON report with keccak256 integrity hash
- Download report for record-keeping

## Scan Page (No WC Required)

Visit `/scan` to manually enter any Ethereum address:
- View ETH balance
- Scan recent approvals
- Known spender labels
- Generate proof snapshot hash

## Project Structure

```
safecryptoproof/
├── prisma/
│   ├── schema.prisma          # Database schema
│   └── seed.ts                # Seed admin user + known spenders
├── src/
│   ├── app/
│   │   ├── layout.tsx         # Root layout
│   │   ├── page.tsx           # Landing page
│   │   ├── globals.css        # Tailwind + custom styles
│   │   ├── admin/
│   │   │   ├── page.tsx       # Admin login + sessions list
│   │   │   └── sessions/[id]/page.tsx  # Session detail + controls
│   │   ├── s/[slug]/page.tsx  # Public session page
│   │   ├── scan/page.tsx      # Read-only address scanner
│   │   └── api/               # API routes
│   │       ├── auth/login/    # Admin authentication
│   │       ├── sessions/      # Session CRUD + events + export + watch
│   │       ├── siwe/          # SIWE nonce + verify
│   │       ├── attestation/   # EIP-712 generate + verify
│   │       ├── labels/        # Spender label management
│   │       └── scan/          # Address scan endpoint
│   ├── components/
│   │   ├── AttackVsSafeLabPanel.tsx  # Educational comparison panel
│   │   ├── LivePayloadPanel.tsx     # WC request/response viewer
│   │   ├── WalletConnectManager.tsx # Safe WC flow controller
│   │   ├── Timeline.tsx             # Event timeline
│   │   ├── TransactionView.tsx      # Transaction decoder view
│   │   ├── RiskPanel.tsx            # Risk score display
│   │   ├── ReplayControls.tsx       # Timeline replay player
│   │   ├── JsonViewer.tsx           # Collapsible JSON viewer
│   │   └── QRCode.tsx               # QR code generator
│   ├── lib/
│   │   ├── constants.ts       # Selectors, topics, allowlist, event kinds
│   │   ├── decoder.ts         # Calldata + log decoder
│   │   ├── risk.ts            # Risk scoring engine
│   │   ├── auth.ts            # Session auth (iron-session)
│   │   ├── walletconnect.ts   # Allowlist + attestation validation
│   │   ├── siwe.ts            # SIWE nonce + message builder
│   │   ├── websocket-client.ts # Frontend WS client
│   │   └── prisma.ts          # Prisma client singleton
│   └── worker/
│       ├── index.ts           # Blockchain monitoring worker
│       └── ws-server.ts       # WebSocket relay server
├── tests/
│   └── core.test.ts           # Core module tests
├── docker-compose.yml         # Postgres container
├── package.json
├── tsconfig.json
├── tailwind.config.ts
├── next.config.js
└── .env.example
```

## Running Tests

```bash
npx tsx --test tests/core.test.ts
```

Tests cover:
- Decoder: approve, transfer, transferFrom calldata decoding
- MAX_UINT256 detection
- Log decoding: Approval + Transfer events
- Risk engine: scoring rules, capping at 100, level classification
- WalletConnect allowlist: all safe methods allowed, all dangerous methods blocked
- Attestation validation: schema enforcement, dangerous field rejection
- Report hash: deterministic keccak256

## Deployment

### Recommended: Node.js Hosting (Fly.io / Render / EC2)

Vercel serverless can't run the worker or WS server. Use Node hosting:

```bash
# Build
npm run build

# Start (production)
node .next/standalone/server.js &   # Next.js
npx tsx src/worker/ws-server.ts &   # WS server
npx tsx src/worker/index.ts &       # Worker
```

Or use a process manager like PM2:
```bash
pm2 start ecosystem.config.js
```

### Environment for Production
- Use a managed Postgres (Neon, Supabase, RDS)
- Use paid RPC endpoints (Alchemy, Infura) for reliable WS pending detection
- Set strong `SESSION_SECRET` and `ADMIN_PASSWORD`
- Set `NEXT_PUBLIC_APP_BASE_URL` to your production domain
- Set `NEXT_PUBLIC_WS_URL` to your production WS endpoint

## Pending Transaction Detection

Pending tx detection is best-effort:
- **WebSocket RPC** (Alchemy/Infura paid): Subscribe to `newPendingTransactions` for near-instant detection
- **Polling fallback**: Scans each new block for matching transactions (12s delay typical)
- Most free RPC endpoints don't support pending tx subscriptions

The worker automatically falls back to polling if WS is unavailable.

## Multi-Chain Ready

The architecture supports multiple chains:
- `chainId` stored per session and transaction
- Provider can be swapped per chain
- MVP implements Ethereum mainnet (chainId=1) only

## License

Educational use. See safety guarantees above.
