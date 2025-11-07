import { createConfig } from "@account-kit/core";
import { alchemy, baseSepolia } from "@account-kit/infra";
import dotenv from "dotenv";
import { type Address, type Hex, toHex } from "viem";

dotenv.config();


export const config = {
  transport: alchemy({ apiKey: process.env.ALCHEMY_API_KEY! }),
  chain: baseSepolia,
  policyId: process.env.ALCHEMY_GAS_POLICY_ID!,
  gasToken: "0xB2448D911BC792c463AF9ED8cf558a85D97c5Bf1" as Address, // USDT on sepolia
  approveBelow: toHex(100n), // 1 USDC
  approveAmount: toHex(10000000n), // 10 USDC
};