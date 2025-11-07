import { encodeFunctionData, parseAbi, Address, isAddress, checksumAddress } from "viem";
import { smartAccountClient, paymasterAddress, publicClient, acc, walletClient } from "./client.js";
import { config } from "./config.js";
import dotenv from "dotenv";
dotenv.config();


/////////////////////////////////////////////////////////
// 1. 使用wallet直接卖出USDT
/////////////////////////////////////////////////////////

async function main() {

    const ETH = "0xee44150250AfF3E6aC25539765F056EDb7F85D7B";
    const USDT = checksumAddress("0xB2448D911BC792c463AF9ED8cf558a85D97c5Bf1");
    const UNISWAP_ROUTER = checksumAddress("0xB26B2De65D07eBB5E54C7F6282424D3be670E1f0");

    // ✅ 5. Build calldata
    const amountIn = BigInt(10000n);   // 0.001 ETH
    const amountOutMin = 0n;         // for demo, no slippage protection
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 60 * 10); // 10 minutes
    const routerV2Abi = parseAbi([
        "function swapExactTokensForETH(uint amountIn, uint amountOutMin, address[] calldata path, address to, uint deadline)"
    ]);
    
    const erc20Abi = parseAbi([
        'function approve(address spender, uint256 amount) public returns (bool)',
        'function transfer(address to, uint256 amount) public returns (bool)',
        "function balanceOf(address) view returns (uint256)"
    ]);
    
    const approveData = encodeFunctionData({
        abi: erc20Abi,
        functionName: "approve",
        args: [UNISWAP_ROUTER, amountIn],
    });
    
    
    const path = [USDT, ETH];

    const swapData = encodeFunctionData({
        abi: routerV2Abi,
        functionName: "swapExactTokensForETH",
        args: [
            amountIn,             // amountIn (例如 1 USDC = 1,000,000 for 6 decimals)
            amountOutMin,                            // amountOutMin（滑点保护，可设 0 测试）
            path as readonly Address[],
            acc.address,          // to（接收 ETH 的地址）
            BigInt(Math.floor(Date.now() / 1000) + 600), // deadline = 当前时间 + 600 秒
        ]
    });
    
    console.log(`swapData: ${swapData}`);

    const approveHash = await walletClient.sendTransaction({
        to: USDT,
        value: 0n,
        data: approveData,
    });
    
    console.log("approve tx:", approveHash);
    
    const approveReceipt = await publicClient.waitForTransactionReceipt({ hash: approveHash });
    console.log("approve receipt:", approveReceipt);

    const hash = await walletClient.sendTransaction({
        to: UNISWAP_ROUTER,
        value: 0n,
        data: swapData,
    });
    
    console.log("tx:", hash);
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    console.log("receipt:", receipt);
}

main();