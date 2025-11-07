import { createSmartWalletClient } from "@account-kit/wallet-client";
import { privateKeyToAccount } from "viem/accounts";
import { alchemy, sepolia, getAlchemyPaymasterAddress } from "@account-kit/infra";
import { LocalAccountSigner } from "@aa-sdk/core";
import dotenv from "dotenv";
import { Hex, createPublicClient, http, createWalletClient } from "viem";

dotenv.config();
const pk = process.env.PRIVATE_KEY!;
const signer = LocalAccountSigner.privateKeyToAccountSigner(pk! as Hex);
export const acc = privateKeyToAccount(pk! as Hex);

console.log(process.env.ALCHEMY_API_KEY)

const clientParam = {
    transport: alchemy({ apiKey: process.env.ALCHEMY_API_KEY! }),
    chain: sepolia,
    policyId: process.env.ALCHEMY_GAS_POLICY_ID!,
    signer: signer,
};

/////////////////////////////////////////////////////////
// 2. 创建 json-rpc 客户端（用于读取链上信息）
/////////////////////////////////////////////////////////

export const publicClient = createPublicClient({
  chain: sepolia,
//   transport: http(`https://eth-sepolia.g.alchemy.com/v2/${process.env.ALCHEMY_API_KEY}`),
  transport: http(),
});

/////////////////////////////////////////////////////////
// 3. 用 Alchemy AA client 包装钱包（支持 paymaster）
/////////////////////////////////////////////////////////

const clientWithoutAccount = createSmartWalletClient(clientParam);
const account = await clientWithoutAccount.requestAccount();


export const smartAccountClient = await createSmartWalletClient({
    ...clientParam,
    account: account.address,
});

export const paymasterAddress = getAlchemyPaymasterAddress(sepolia, '0.7.0');
console.log('💰 Paymaster address:', paymasterAddress);

export const walletClient = createWalletClient({
  chain: sepolia,
  account: acc,
  transport: http(),
});