import { encodeFunctionData, parseAbi, Address, isAddress, checksumAddress } from "viem";
import { smartAccountClient, paymasterAddress, publicClient, acc, walletClient } from "./client.js";
import { config } from "./config.js";
import dotenv from "dotenv";
dotenv.config();

/////////////////////////////////////////////////////////
// 1. 使用wallet直接买入USDT
/////////////////////////////////////////////////////////


async function main() {
  const ETH = "0xee44150250AfF3E6aC25539765F056EDb7F85D7B";
  const USDT = checksumAddress("0xB2448D911BC792c463AF9ED8cf558a85D97c5Bf1");
  const UNISWAP_ROUTER = checksumAddress("0xB26B2De65D07eBB5E54C7F6282424D3be670E1f0");

  // ✅ 5. Build calldata
  const amountIn = BigInt(1e14);
  const amountOutMin = 0n;         // for demo, no slippage protection
  const deadline = BigInt(Math.floor(Date.now() / 1000) + 60 * 10); // 10 minutes

  const routerV2Abi = parseAbi([
    "function swapExactETHForTokens(uint amountOutMin, address[] path, address to, uint deadline) payable returns (uint[] amounts)"
  ]);
  
  const path = [ETH, USDT];

  const swapData = encodeFunctionData({
    abi: routerV2Abi,
    functionName: "swapExactETHForTokens",
    args: [
      amountOutMin,
      path as readonly Address[],
      acc.address,    // recipient
      BigInt(deadline)
    ],
  });
  
  console.log(`swapData: ${swapData}`)

  const hash = await walletClient.sendTransaction({
    to: UNISWAP_ROUTER,
    value: amountIn,
    data: swapData,
  });

  console.log("tx:", hash);

  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  console.log("receipt:", receipt);
}

main();