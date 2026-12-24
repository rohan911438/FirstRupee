import fhevmPlugin from "@fhevm/hardhat-plugin-v3";
import toolbox from "@nomicfoundation/hardhat-toolbox-mocha-ethers";
import { defineConfig } from "hardhat/config";

export default defineConfig({
  plugins: [toolbox, fhevmPlugin],
  solidity: {
    version: "0.8.27",
    settings: { evmVersion: "cancun", viaIR: true, optimizer: { enabled: true, runs: 200 } },
  },
});
