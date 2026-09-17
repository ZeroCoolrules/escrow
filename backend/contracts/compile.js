const fs = require("fs");
const path = require("path");
const solc = require("solc");

const src = fs.readFileSync(path.join(__dirname, "VelvetEscrow.sol"), "utf8");
const input = {
  language: "Solidity",
  sources: { "VelvetEscrow.sol": { content: src } },
  settings: { outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } } },
};
const out = JSON.parse(solc.compile(JSON.stringify(input)));
if (out.errors) {
  const fatal = out.errors.filter((e) => e.severity === "error");
  out.errors.forEach((e) => console.error(e.formattedMessage));
  if (fatal.length) process.exit(1);
}
const c = out.contracts["VelvetEscrow.sol"]["VelvetEscrow"];
const artifact = { abi: c.abi, bytecode: "0x" + c.evm.bytecode.object };
fs.writeFileSync(path.join(__dirname, "VelvetEscrow.json"), JSON.stringify(artifact, null, 2));
console.log("Wrote VelvetEscrow.json | bytecode bytes:", c.evm.bytecode.object.length / 2);
