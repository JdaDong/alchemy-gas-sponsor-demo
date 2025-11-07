import { encodeFunctionData, parseAbi, Address, isAddress, checksumAddress, parseEther } from "viem";
import { smartAccountClient, paymasterAddress, publicClient, acc, walletClient } from "./client.js";
import { config } from "./config.js";
import dotenv from "dotenv";
dotenv.config();


async function main() {
  console.log("🚀 Sending sponsored transaction...");
  /////////////////////////////////////////////////////////
  // 1. 准备交易：Uniswap universal router swap ETH → USDC
  /////////////////////////////////////////////////////////

  const USDC = checksumAddress("0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984");
  const ETH = "0xee44150250AfF3E6aC25539765F056EDb7F85D7B";
  const USDT = checksumAddress("0xB2448D911BC792c463AF9ED8cf558a85D97c5Bf1");
  const UNISWAP_ROUTER = checksumAddress("0xB26B2De65D07eBB5E54C7F6282424D3be670E1f0");

  const amountIn = BigInt(1e14);  // 0.001 ETH
  const amountOutMin = 0n;        // demo: 不做滑点保护

  console.log(`acc address: ${acc.address}`)

  console.log("recipient:", USDC);
  console.log("isAddress:", isAddress(USDC));
  console.log("checksum:", checksumAddress(USDC));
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
  // 2. 如果交易的value 需要 大于0 且合约里会使用到 需要补充aa 的eth 余额
  /////////////////////////////////////////////////////////

  const smartAccount = await smartAccountClient.requestAccount();
  console.log("Smart Account Address:", smartAccount.address);

  await checkAndFundSmartAccount(smartAccount.address, USDT);

  /////////////////////////////////////////////////////////
  // 3. 调用 prepareCall -> signPreparedCalls -> sendPreparedCalls
  //  gasToken 地址为 createPolicy 配置的token
  /////////////////////////////////////////////////////////


  const preparedCalls = await smartAccountClient.prepareCalls({
    calls: [
    {
        to: UNISWAP_ROUTER,
        value: `0x${amountIn.toString(16)}`,
        data: swapDataRouter,
    }
    ],
    capabilities: {
        paymasterService: {
        policyId: process.env.ALCHEMY_ERC20_GAS_POLICY_ID!,
        erc20: {
          tokenAddress: config.gasToken,
          // postOpSettings: {
          //   autoApprove: {
          //     below: config.approveBelow,
          //     amount: config.approveAmount,
          //   },
          // },
        },

      },
    },
  });
  console.log("prepare call")
  console.log(preparedCalls)
  const signedCalls = await smartAccountClient.signPreparedCalls(preparedCalls);
  console.log("sign prepare call")
  const callRes = await smartAccountClient.sendPreparedCalls(signedCalls);
  console.log("send prepare call")
  console.log("✅ Transaction sent!");
  const res = await smartAccountClient.waitForCallsStatus({id: callRes?.preparedCallIds[0]});
  console.log(res)
  const finalRes = await smartAccountClient.getCallsStatus(callRes?.preparedCallIds[0]!);
  console.log(`View: https://sepolia.etherscan.io/tx/${finalRes.receipts[0].transactionHash}`);
}

async function fundSmartAccount(smartAccountAddress: `0x${string}`) {
  console.log("Funding smart account:", smartAccountAddress);

  const hash = await walletClient.sendTransaction({
    to: smartAccountAddress,
    value: parseEther("0.05"), // 充值 0.005 ETH
  });

  console.log("tx:", hash);
  const receipt = await publicClient.waitForTransactionReceipt({ hash });

  console.log("✅ SA funded!");
  console.log(receipt);
}

async function hasERC20Balance(erc20Address: Address, address: Address): Promise<boolean> {
  const balance = await publicClient.readContract({
    address: erc20Address,
    abi: [
      {
        name: 'balanceOf',
        type: 'function',
        stateMutability: 'view',
        inputs: [{ type: 'address', name: 'account' }],
        outputs: [{ type: 'uint256' }],
      },
    ],
    functionName: 'balanceOf',
    args: [address],
  })
  return balance > 0n
}

// 转账函数（伪代码，需用钱包签名并发送交易）
async function transferERC20(erc20Address: Address, to: Address, amount: bigint) {
  // 注意：要使用 walletClient 发送交易，需要钱包客户端初始化带私钥
  const tx = await walletClient.writeContract({
    address: erc20Address,
    abi: [
      {
        name: 'transfer',
        type: 'function',
        stateMutability: 'nonpayable',
        inputs: [
          { type: 'address', name: 'to' },
          { type: 'uint256', name: 'amount' },
        ],
        outputs: [{ type: 'bool' }],
      },
    ],
    functionName: 'transfer',
    args: [to, amount],
  })
  console.log('Transfer tx hash:', tx)
  return tx
}

// 主流程
async function checkAndFundSmartAccount(smartAccountAddress: Address, erc20Address: Address) {
  const hasBalance = await hasERC20Balance(erc20Address, smartAccountAddress)
  if (hasBalance) {
    console.log('Smart Account has ERC20 balance > 0, no need to fund.')
    return
  }

  console.log('Smart Account has 0 ERC20 balance, sending tokens...')

  const erc20Abi = parseAbi(["function balanceOf(address) view returns (uint256)"]);
   // 用户地址
   const balance = await publicClient.readContract({
    address: erc20Address,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [acc.address],
    });
    console.log("balance:", balance);

  // 这里定义你要转多少代币，单位是最小单位（wei）
  // 例如转 1 个代币，代币小数是18位，则：
  const amount = BigInt(balance/10n) // 1 * 10^18

  const txHash = await transferERC20(erc20Address, smartAccountAddress, amount)
  console.log('Transfer sent, tx hash:', txHash)
}


main().catch(console.error);