import { createPublicClient, http, encodeFunctionData } from "viem";
import {acc, publicClient, smartAccountClient, walletClient} from "./client"
import { parseAbi, checksumAddress, Address } from "viem";

async function main(){
    // ERC20 ABI（balanceOf）
    const erc20Abi = parseAbi([
          'function approve(address spender, uint256 amount) public returns (bool)',
          'function transfer(address to, uint256 amount) public returns (bool)',
          "function balanceOf(address) view returns (uint256)"
        ]);

    const token = checksumAddress("0xB2448D911BC792c463AF9ED8cf558a85D97c5Bf1")  // USDC
    const ETH = "0xee44150250AfF3E6aC25539765F056EDb7F85D7B";

    const user = checksumAddress("0x3D317f3272D1a09c983cf4e5aC9E5b37586C8a40")   // 用户地址

    const UNISWAP_ROUTER = checksumAddress("0xB26B2De65D07eBB5E54C7F6282424D3be670E1f0");


    const balance = await publicClient.readContract({
        address: token,
        abi: erc20Abi,
        functionName: "balanceOf",
        args: [user],
    });
    
    console.log("balance:", balance);

    const abi = parseAbi([
      "function swapExactTokensForETH(uint amountIn, uint amountOutMin, address[] calldata path, address to, uint deadline)"
    ]);

const smartAccount = await smartAccountClient.requestAccount()

const [hasBalance, smartBalance] = await hasERC20Balance(token, smartAccount.address)
  if (!hasBalance) {
    console.log('Smart Account has ERC20 balance > 0, no need to fund.')
    return
  }

const amountIn = BigInt(smartBalance/5n);             // amountIn (例如 1 USDC = 1,000,000 for 6 decimals)

const approveData = encodeFunctionData({
    abi: erc20Abi,
    functionName: "approve",
    args: [UNISWAP_ROUTER, amountIn], // 0.001 Token
  });

const calldata = encodeFunctionData({
  abi,
  functionName: "swapExactTokensForETH",
  args: [
    amountIn,             // amountIn (例如 1 USDC = 1,000,000 for 6 decimals)
    0n,                            // amountOutMin（滑点保护，可设 0 测试）
    [
      token,            // path[0] tokenIn
      ETH             // path[1] tokenOut
    ],
    acc.address,          // to（接收 ETH 的地址）
    BigInt(Math.floor(Date.now() / 1000) + 600), // deadline = 当前时间 + 600 秒
  ],
});

const prepared = await smartAccountClient.prepareCalls({
  calls: [
    {
      to: token,
      data: approveData,
      value: '0x0',
    },
    {
      to: UNISWAP_ROUTER,
      data: calldata,
      value: '0x0',
    },
  ],
  capabilities: {
    paymasterService: {
      policyId: process.env.ALCHEMY_GAS_POLICY_ID!,
    },
  },
});

  const signed = await smartAccountClient.signPreparedCalls(prepared);
  const callRes = await smartAccountClient.sendPreparedCalls(signed);
  const res = await smartAccountClient.waitForCallsStatus({id: callRes?.preparedCallIds[0]});
  console.log(res);
  const finalRes = await smartAccountClient.getCallsStatus(callRes?.preparedCallIds[0]!);
  console.log(finalRes);

  console.log(`View: https://sepolia.etherscan.io/tx/${finalRes.receipts[0].transactionHash}`);
}

async function hasERC20Balance(erc20Address: Address, address: Address): Promise<[boolean, bigint]> {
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
  return [balance > 0n, balance]
}

main().catch(console.error);

