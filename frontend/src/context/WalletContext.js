import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { BrowserProvider } from "ethers";
import api from "../lib/api";

const WalletContext = createContext(null);
export const useWallet = () => useContext(WalletContext);

const SEPOLIA = "0xaa36a7"; // 11155111

export function WalletProvider({ children }) {
  const [address, setAddress] = useState(null);
  const [user, setUser] = useState(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  const hasMetaMask = typeof window !== "undefined" && window.ethereum;

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await api.get("/auth/me");
      setUser(data);
      setAddress(data.address);
    } catch {
      localStorage.removeItem("vv_token");
      setUser(null);
      setAddress(null);
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("vv_token");
    if (token) refreshUser().finally(() => setLoaded(true));
    else setLoaded(true);
  }, [refreshUser]);

  const connect = async () => {
    setError("");
    if (!hasMetaMask) {
      setError("MetaMask not detected. Install the MetaMask browser extension to continue.");
      return;
    }
    setConnecting(true);
    try {
      const provider = new BrowserProvider(window.ethereum);
      await provider.send("eth_requestAccounts", []);
      // Ensure Sepolia testnet
      try {
        await window.ethereum.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: SEPOLIA }],
        });
      } catch (e) {
        if (e.code === 4902) {
          await window.ethereum.request({
            method: "wallet_addEthereumChain",
            params: [{
              chainId: SEPOLIA,
              chainName: "Sepolia Testnet",
              nativeCurrency: { name: "SepoliaETH", symbol: "ETH", decimals: 18 },
              rpcUrls: ["https://rpc.sepolia.org"],
              blockExplorerUrls: ["https://sepolia.etherscan.io"],
            }],
          });
        }
      }
      const signer = await provider.getSigner();
      const addr = (await signer.getAddress()).toLowerCase();
      const { data: nonceData } = await api.post("/auth/nonce", { address: addr });
      const signature = await signer.signMessage(nonceData.message);
      const { data } = await api.post("/auth/verify", { address: addr, signature });
      localStorage.setItem("vv_token", data.token);
      setUser(data.user);
      setAddress(data.user.address);
    } catch (e) {
      setError(e?.response?.data?.detail || e?.message || "Connection failed");
    } finally {
      setConnecting(false);
    }
  };

  const loginDemo = async () => {
    setError("");
    setConnecting(true);
    try {
      const { data } = await api.post("/auth/demo");
      localStorage.setItem("vv_token", data.token);
      setUser(data.user);
      setAddress(data.user.address);
    } catch (e) {
      setError(e?.response?.data?.detail || "Demo login failed");
    } finally {
      setConnecting(false);
    }
  };

  const disconnect = () => {
    localStorage.removeItem("vv_token");
    setUser(null);
    setAddress(null);
  };

  return (
    <WalletContext.Provider
      value={{ address, user, connect, loginDemo, disconnect, connecting, error, hasMetaMask, refreshUser, loaded, setUser }}
    >
      {children}
    </WalletContext.Provider>
  );
}
