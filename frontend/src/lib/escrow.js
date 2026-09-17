import { BrowserProvider, Contract, parseEther } from "ethers";
import api from "./api";

export async function getEscrowConfig() {
  const { data } = await api.get("/escrow/config");
  return data;
}

async function getContract(cfg) {
  if (!window.ethereum) throw new Error("MetaMask is required for on-chain escrow.");
  const provider = new BrowserProvider(window.ethereum);
  await provider.send("eth_requestAccounts", []);
  const signer = await provider.getSigner();
  return new Contract(cfg.address, cfg.abi, signer);
}

export async function createDeal(cfg, seller, amountEth, ref) {
  const c = await getContract(cfg);
  const tx = await c.createDeal(seller, ref, { value: parseEther(String(amountEth)) });
  const receipt = await tx.wait();
  let onchainId = null;
  for (const log of receipt.logs) {
    try {
      const parsed = c.interface.parseLog(log);
      if (parsed && parsed.name === "DealCreated") onchainId = Number(parsed.args.id);
    } catch {
      /* not our event */
    }
  }
  return { txHash: tx.hash, onchainId };
}

export async function confirmDeal(cfg, onchainId) {
  const c = await getContract(cfg);
  const tx = await c.confirm(onchainId);
  await tx.wait();
  return tx.hash;
}

export async function refundDeal(cfg, onchainId) {
  const c = await getContract(cfg);
  const tx = await c.refund(onchainId);
  await tx.wait();
  return tx.hash;
}
