import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  // Seed admin user
  const adminPassword = process.env.ADMIN_PASSWORD || "changeme_in_production";
  const hash = await bcrypt.hash(adminPassword, 12);
  await prisma.adminUser.upsert({
    where: { username: process.env.ADMIN_USERNAME || "admin" },
    update: { passwordHash: hash },
    create: {
      username: process.env.ADMIN_USERNAME || "admin",
      passwordHash: hash,
    },
  });
  console.log("✓ Admin user seeded");

  // Seed known spender labels (Ethereum mainnet)
  const spenders = [
    { address: "0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45", label: "Uniswap Universal Router", category: "DEX" },
    { address: "0xEf1c6E67703c7BD7107eed8303Fbe6EC2554BF6B", label: "Uniswap Universal Router v2", category: "DEX" },
    { address: "0x3fC91A3afd70395Cd496C647d5a6CC9D4B2b7FAD", label: "Uniswap Universal Router v3", category: "DEX" },
    { address: "0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D", label: "Uniswap V2 Router", category: "DEX" },
    { address: "0xE592427A0AEce92De3Edee1F18E0157C05861564", label: "Uniswap V3 Router", category: "DEX" },
    { address: "0xd9e1cE17f2641f24aE83637ab66a2cca9C378B9F", label: "SushiSwap Router", category: "DEX" },
    { address: "0x1111111254EEB25477B68fb85Ed929f73A960582", label: "1inch v5 Router", category: "DEX Aggregator" },
    { address: "0x881D40237659C251811CEC9c364ef91dC08D300C", label: "Metamask Swap Router", category: "DEX Aggregator" },
    { address: "0x00000000006c3852cbEf3e08E8dF289169EdE581", label: "OpenSea Seaport", category: "NFT Marketplace" },
    { address: "0x000000000000Ad05Ccc4F10045630fb830B95127", label: "Blur Marketplace", category: "NFT Marketplace" },
    { address: "0x7Be8076f4EA4A4AD08075C2508e481d6C946D12b", label: "OpenSea Wyvern", category: "NFT Marketplace (Legacy)" },
    { address: "0x4Dbd4fc535Ac27206064B68FfCf827b0A60BAB3f", label: "Arbitrum Delayed Inbox", category: "Bridge" },
    { address: "0x99C9fc46f92E8a1c0deC1b1747d010903E884bE1", label: "Optimism Gateway", category: "Bridge" },
    { address: "0x40ec5B33f54e0E8A33A975908C5BA1c14e5BbbDf", label: "Polygon ERC20 Bridge", category: "Bridge" },
    { address: "0x5f3f1dBD7B74C6B46e8c44f98792A1dAf8d69154", label: "Stargate Router", category: "Bridge" },
    { address: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2", label: "WETH", category: "Token" },
    { address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", label: "USDC", category: "Token" },
    { address: "0xdAC17F958D2ee523a2206206994597C13D831ec7", label: "USDT", category: "Token" },
    { address: "0x6B175474E89094C44Da98b954EedeAC495271d0F", label: "DAI", category: "Token" },
  ];

  for (const s of spenders) {
    await prisma.spenderLabel.upsert({
      where: { chainId_address: { chainId: 1, address: s.address.toLowerCase() } },
      update: { label: s.label, category: s.category },
      create: {
        chainId: 1,
        address: s.address.toLowerCase(),
        label: s.label,
        category: s.category,
      },
    });
  }
  console.log(`✓ ${spenders.length} spender labels seeded`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
