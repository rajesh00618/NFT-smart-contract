# NftCollection (ERC-721) — Hardhat + Docker

## Quick start (local)
1. Install dependencies:
   npm install

2. Compile:
   npm run compile

3. Run tests:
   npm test

## Using Docker (fully isolated)
Build:
  docker build -t nft-contract .

Run (tests execute inside container):
  docker run --rm nft-contract

The container will compile and run the Hardhat test suite and print results.

## Contract highlights
- Owner-only `safeMint(to, tokenId, tokenURI)` with maxSupply and tokenId range checks.
- Pausable: owner can pause/unpause (affects mint & transfers).
- `tokenURI` supports baseURI + per-token override.
- `burn(tokenId)` allowed for owner/approved to destroy tokens and decrement totalSupply.
- Events emitted as per ERC-721; also `URISet` emitted for tokenURI changes.

## Testing
Tests cover:
- minting happy paths and failure paths
- transfers, approvals, operator approvals
- tokenURI resolution and per-token overrides
- burn effects on balances and totalSupply
- event emission checks
- a simple gas sanity check for mint + transfer

## Notes
- Uses OpenZeppelin (well-audited) for ERC721 implementation.
- Adjust MAX_GAS in test if needed for different runtime environments.
