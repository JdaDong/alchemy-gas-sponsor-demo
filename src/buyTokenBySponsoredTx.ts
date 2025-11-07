import { encodeFunctionData, parseAbi, Address, isAddress, checksumAddress, parseEther } from "viem";
import { smartAccountClient, paymasterAddress, publicClient, acc, walletClient } from "./client.js";
import type { SmartWalletClient } from "@account-kit/wallet-client";
import dotenv from "dotenv";
dotenv.config();


async function main() {
  console.log("🚀 Sending sponsored transaction...");

  /////////////////////////////////////////////////////////
  // // 1. 准备交易：Uniswap universal router swap ETH → USDC
  // /////////////////////////////////////////////////////////
  const ETH = "0xee44150250AfF3E6aC25539765F056EDb7F85D7B";
  const USDT = checksumAddress("0xB2448D911BC792c463AF9ED8cf558a85D97c5Bf1");
  const UNISWAP_ROUTER = checksumAddress("0xB26B2De65D07eBB5E54C7F6282424D3be670E1f0");

  const amountIn = BigInt(1e14);  // 0.001 ETH
  const amountOutMin = 0n;        // demo: 不做滑点保护

  console.log(`acc address: ${acc.address}`);
  const routerV2Abi = parseAbi([
    "function swapExactETHForTokens(uint amountOutMin, address[] path, address to, uint deadline) payable returns (uint[] amounts)"
  ]);
  const deadline = Math.floor(Date.now() / 1000) + 60 * 10;
  const path = [ETH, USDT];
  
  const swapDataRouter = encodeFunctionData({
    abi: routerV2Abi,
    functionName: "swapExactETHForTokens",
    args: [
      amountOutMin,
      path as readonly Address[],
      acc.address,    // recipient
      BigInt(deadline)
    ],
  });
  
  console.log(`swapDataRouter: ${swapDataRouter}`)

  /////////////////////////////////////////////////////////
  // // 2. 如果交易的value 需要 大于0 且合约里会使用到 需要补充aa 的eth 余额
  // /////////////////////////////////////////////////////////
  const smartAccount = await smartAccountClient.requestAccount();
  console.log("Smart Account Address:", smartAccount.address);
  await ensureSmartAccountEth(
    smartAccount.address,   // 你的 Alchemy Smart Account 实例
    amountIn,       // 需要多少 ETH
  );
  ////////////////////////////////////////////////////////
  // 3. 调用 prepareCall -> signPreparedCalls -> sendPreparedCalls
  /////////////////////////////////////////////////////////

  const preparedCalls = await smartAccountClient.prepareCalls({
    calls: [
      {
        to: UNISWAP_ROUTER,
        value: `0x${amountIn.toString(16)}`,
        data: swapDataRouter,
      },
    ],
    capabilities: {
      paymasterService: {
        policyId: process.env.ALCHEMY_GAS_POLICY_ID!,
      },
    },
  });
  
  console.log("prepare call: ", preparedCalls);
  const signedCalls = await smartAccountClient.signPreparedCalls(preparedCalls);
  console.log("sign prepare call: ", signedCalls);
  const callRes = await smartAccountClient.sendPreparedCalls(signedCalls);
  console.log("send prepare call");
  console.log("✅ Transaction sent!");
  const res = await smartAccountClient.waitForCallsStatus({id: callRes?.preparedCallIds[0]});
  console.log(res);
  const finalRes = await smartAccountClient.getCallsStatus(callRes?.preparedCallIds[0]!);
  console.log(`View: https://sepolia.etherscan.io/tx/${finalRes.receipts[0].transactionHash}`);
}

async function fundSmartAccount(smartAccountAddress: `0x${string}`, value: bigint) {
  console.log("Funding smart account:", smartAccountAddress);

  const hash = await walletClient.sendTransaction({
    to: smartAccountAddress,
    value: value, // 充值 0.005 ETH
  });

  console.log("tx:", hash);
  const receipt = await publicClient.waitForTransactionReceipt({ hash });

  console.log("✅ SA funded!");
  console.log(receipt);
}

/**
 * 确保 smart account 有足够的 ETH 余额
 * @param smartAccount - Alchemy Smart Account client
 * @param minAmountWei - 最小需要的 ETH（单位：wei）
 * @param fromPk - 用于转账补 ETH 的 EOA 私钥
 */
async function ensureSmartAccountEth(
  saAddress: `0x${string}`,
  minAmountWei: bigint,
) {
  // 查询 SA 余额
  const saBalance = await publicClient.getBalance({address: saAddress});

  console.log("SA Balance:", saBalance.toString());
  console.log("minAmountWei:", minAmountWei.toString());

  if (saBalance >= minAmountWei) {
    console.log("✅ Smart Account ETH 足够");
    return;
  }
  // 计算需要补的数量
  const need = minAmountWei - saBalance;
  console.log("⚠️ 余额不足，需要补:", need.toString());

  await fundSmartAccount(saAddress, need);
  console.log("✅ 已补 ETH");
}

main().catch(console.error);