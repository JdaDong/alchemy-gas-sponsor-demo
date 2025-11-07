### 创建policy(EVM)



#### 创建policy(Gas Sponsor)
 
 都是必传参数
```shell
curl --location 'https://manage.g.alchemy.com/api/gasManager/policy' \
--header 'Authorization: Bearer <TOKEN>' \
--header 'Content-Type: application/json' \
--data '{
  "policyName": "gasdemo02",
  "policyType": "sponsorship",
  "appId": "7ed0nrzgg3pclr6y",
  "networks": [
    "ETH_SEPOLIA",
  ],
  "rules": {
    "startTimeUnix": "1730951877",
    "rules": {
       "sponsorshipExpiryMs": "600000"
    }
  }
}'


```

#### 创建policy(ERC20)

```shell
curl --location 'https://manage.g.alchemy.com/api/gasManager/policy' \
--header 'Authorization: Bearer <TOKEN>' \
--header 'Content-Type: application/json' \
--header 'Cookie: _cfuvid=RdZNaQVf0atrt19raQZhj_fV.MN2CD6SCL13WWknJIw-1762483678658-0.0.1.1-604800000' \
--data '{
  "policyName": "erc20demo02",
  "policyType": "erc20",
  "appId": "7ed0nrzgg3pclr6y",
  "networks": [
    "ETH_SEPOLIA"
  ],
  "erc20Rules": {
    "tokens": [
        {
            "network": "ETH_SEPOLIA",
            "tokenAddress": "0xB2448D911BC792c463AF9ED8cf558a85D97c5Bf1",
            "priceReferenceNetwork": "ETH_MAINNET", // 价格参考网络 
            "priceReferenceTokenAddress": "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48" // 价格参考代币
        }
    ],
    "recipientAddress": "", // 收费地址
    "usePostOp": true,
    "startTimeUnix": "1730951877",
    "rules": {
       
       "sponsorshipExpiryMs": "600000"
    }
  }
}'
```

### SDK

### 合约交易

#### value > 0 (示例： 买token) 使用eth付费
交易前需要保证aa账户有eth余额

```shell
npx tsx src/buyTokenBySponsoredTx.ts
```

#### value > 0 (示例： 买token) 使用erc20付费
交易前需要保证aa账户有eth余额

```shell
npx tsx src/buyTokenGasByERC20.ts
```


#### value = 0 (示例：卖token)
交易前需要保证policy配置的地址有对应token的余额
```shell
npx tsx src/sellTokenGasBySponsor.ts 
```
