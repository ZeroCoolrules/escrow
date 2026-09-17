"""Compile & deploy VelvetEscrow.sol to Sepolia.

Usage:
    DEPLOYER_PRIVATE_KEY=0x... SEPOLIA_RPC_URL=https://... \
        python deploy_escrow.py

Writes the deployed address + ABI to /app/backend/escrow_deployment.json and
/app/frontend/src/lib/escrow.json so the frontend can call the contract.
"""
import os, json, sys
from pathlib import Path

from solcx import compile_standard, install_solc
from web3 import Web3

SOL_VERSION = "0.8.20"
RPC = os.environ.get("SEPOLIA_RPC_URL", "https://ethereum-sepolia-rpc.publicnode.com")
PK = os.environ.get("DEPLOYER_PRIVATE_KEY")
CONTRACT = Path(__file__).parent / "contracts" / "VelvetEscrow.sol"


def main():
    if not PK:
        print("ERROR: set DEPLOYER_PRIVATE_KEY env var")
        sys.exit(1)
    install_solc(SOL_VERSION)
    source = CONTRACT.read_text()
    compiled = compile_standard({
        "language": "Solidity",
        "sources": {"VelvetEscrow.sol": {"content": source}},
        "settings": {"outputSelection": {"*": {"*": ["abi", "evm.bytecode.object"]}}},
    }, solc_version=SOL_VERSION)

    c = compiled["contracts"]["VelvetEscrow.sol"]["VelvetEscrow"]
    abi = c["abi"]
    bytecode = c["evm"]["bytecode"]["object"]

    w3 = Web3(Web3.HTTPProvider(RPC))
    if not w3.is_connected():
        print("ERROR: cannot connect to RPC", RPC)
        sys.exit(1)
    acct = w3.eth.account.from_key(PK)
    print("Deployer:", acct.address)
    bal = w3.eth.get_balance(acct.address)
    print("Balance:", w3.from_wei(bal, "ether"), "ETH")
    if bal == 0:
        print("ERROR: deployer has 0 Sepolia ETH. Fund it from a faucet.")
        sys.exit(1)

    Escrow = w3.eth.contract(abi=abi, bytecode=bytecode)
    nonce = w3.eth.get_transaction_count(acct.address)
    tx = Escrow.constructor().build_transaction({
        "from": acct.address, "nonce": nonce,
        "gas": 900000, "gasPrice": w3.eth.gas_price, "chainId": 11155111,
    })
    signed = w3.eth.account.sign_transaction(tx, PK)
    raw = getattr(signed, "raw_transaction", None) or signed.rawTransaction
    tx_hash = w3.eth.send_raw_transaction(raw)
    print("Deploy tx:", tx_hash.hex())
    receipt = w3.eth.wait_for_transaction_receipt(tx_hash, timeout=180)
    address = receipt.contractAddress
    print("Deployed at:", address)

    out = {"address": address, "abi": abi, "chainId": 11155111,
           "tx_hash": tx_hash.hex(), "deployer": acct.address}
    (Path(__file__).parent / "escrow_deployment.json").write_text(json.dumps(out, indent=2))
    fe = Path("/app/frontend/src/lib/escrow.json")
    fe.write_text(json.dumps({"address": address, "abi": abi, "chainId": 11155111}, indent=2))
    print("Wrote escrow_deployment.json and frontend/src/lib/escrow.json")


if __name__ == "__main__":
    main()
