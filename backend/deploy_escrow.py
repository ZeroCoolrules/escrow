"""Deploy the precompiled VelvetEscrow contract to Sepolia.

The contract is compiled ahead of time via contracts/compile.js (solc npm),
so this script only needs web3 + a funded deployer key.

Usage:
    DEPLOYER_PRIVATE_KEY=0x<64 hex chars> \
    SEPOLIA_RPC_URL=https://ethereum-sepolia-rpc.publicnode.com \
        python deploy_escrow.py

On success it writes:
    /app/backend/escrow_deployment.json   (address + abi + tx)
    /app/frontend/src/lib/escrow.json      (address + abi for the frontend)
"""
import os, json, sys
from pathlib import Path
from web3 import Web3

RPC = os.environ.get("SEPOLIA_RPC_URL", "https://ethereum-sepolia-rpc.publicnode.com")
PK = os.environ.get("DEPLOYER_PRIVATE_KEY")
ARTIFACT = Path(__file__).parent / "contracts" / "VelvetEscrow.json"


def main():
    if not PK or not PK.startswith("0x") or len(PK) != 66:
        print("ERROR: DEPLOYER_PRIVATE_KEY must be a 0x-prefixed 64-hex-character private key "
              "(66 chars total). You may have provided a wallet ADDRESS (42 chars) instead.")
        sys.exit(1)

    art = json.loads(ARTIFACT.read_text())
    abi, bytecode = art["abi"], art["bytecode"]

    w3 = Web3(Web3.HTTPProvider(RPC))
    if not w3.is_connected():
        print("ERROR: cannot connect to RPC", RPC); sys.exit(1)

    acct = w3.eth.account.from_key(PK)
    bal = w3.eth.get_balance(acct.address)
    print("Deployer:", acct.address, "| balance:", w3.from_wei(bal, "ether"), "ETH")
    if bal == 0:
        print("ERROR: deployer has 0 Sepolia ETH. Fund it, then re-run.")
        sys.exit(1)

    Escrow = w3.eth.contract(abi=abi, bytecode=bytecode)
    tx = Escrow.constructor().build_transaction({
        "from": acct.address,
        "nonce": w3.eth.get_transaction_count(acct.address),
        "gas": 900000,
        "maxFeePerGas": w3.eth.gas_price * 2,
        "maxPriorityFeePerGas": w3.to_wei(2, "gwei"),
        "chainId": 11155111,
    })
    signed = w3.eth.account.sign_transaction(tx, PK)
    raw = getattr(signed, "raw_transaction", None) or signed.rawTransaction
    tx_hash = w3.eth.send_raw_transaction(raw)
    print("Deploy tx:", tx_hash.hex(), "— waiting for confirmation...")
    receipt = w3.eth.wait_for_transaction_receipt(tx_hash, timeout=240)
    address = receipt.contractAddress
    print("Deployed VelvetEscrow at:", address)

    (Path(__file__).parent / "escrow_deployment.json").write_text(json.dumps(
        {"address": address, "abi": abi, "chainId": 11155111,
         "tx_hash": tx_hash.hex(), "deployer": acct.address}, indent=2))
    Path("/app/frontend/src/lib/escrow.json").write_text(json.dumps(
        {"address": address, "abi": abi, "chainId": 11155111}, indent=2))
    print("Wrote escrow_deployment.json and frontend/src/lib/escrow.json — feature is now LIVE.")


if __name__ == "__main__":
    main()
