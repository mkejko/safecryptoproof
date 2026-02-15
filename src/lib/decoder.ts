import { ethers } from "ethers";
import { SELECTORS, SELECTOR_NAMES, TOPICS, TOPIC_NAMES, MAX_UINT256 } from "./constants";

export interface DecodedTxInput {
  selector: string;
  method: string;
  params: Record<string, string>;
  isUnlimitedApproval?: boolean;
  warnings: string[];
}

export interface DecodedLog {
  eventName: string;
  params: Record<string, string>;
  isUnlimitedApproval?: boolean;
  warnings: string[];
}

const erc20Iface = new ethers.Interface([
  "function approve(address spender, uint256 value)",
  "function transfer(address to, uint256 value)",
  "function transferFrom(address from, address to, uint256 value)",
  "function permit(address owner, address spender, uint256 value, uint256 deadline, uint8 v, bytes32 r, bytes32 s)",
  "event Approval(address indexed owner, address indexed spender, uint256 value)",
  "event Transfer(address indexed from, address indexed to, uint256 value)",
]);

/**
 * Decode calldata of an ERC-20 transaction.
 */
export function decodeTxInput(input: string): DecodedTxInput | null {
  if (!input || input === "0x" || input.length < 10) return null;

  const selector = input.slice(0, 10).toLowerCase();
  const methodName = SELECTOR_NAMES[selector];

  if (!methodName) {
    return {
      selector,
      method: "unknown",
      params: { raw: input },
      warnings: ["Unknown method selector"],
    };
  }

  const warnings: string[] = [];

  try {
    if (selector === SELECTORS.APPROVE) {
      const decoded = erc20Iface.decodeFunctionData("approve", input);
      const spender = decoded[0] as string;
      const value = decoded[1] as bigint;
      const isUnlimited = value === MAX_UINT256;
      if (isUnlimited) warnings.push("UNLIMITED APPROVAL – spender can drain entire token balance");
      return {
        selector,
        method: "approve",
        params: {
          spender: spender.toLowerCase(),
          value: value.toString(),
          valueFormatted: isUnlimited ? "MAX_UINT256 (unlimited)" : ethers.formatUnits(value, 18),
        },
        isUnlimitedApproval: isUnlimited,
        warnings,
      };
    }

    if (selector === SELECTORS.TRANSFER) {
      const decoded = erc20Iface.decodeFunctionData("transfer", input);
      return {
        selector,
        method: "transfer",
        params: {
          to: (decoded[0] as string).toLowerCase(),
          value: (decoded[1] as bigint).toString(),
          valueFormatted: ethers.formatUnits(decoded[1] as bigint, 18),
        },
        warnings,
      };
    }

    if (selector === SELECTORS.TRANSFER_FROM) {
      const decoded = erc20Iface.decodeFunctionData("transferFrom", input);
      return {
        selector,
        method: "transferFrom",
        params: {
          from: (decoded[0] as string).toLowerCase(),
          to: (decoded[1] as string).toLowerCase(),
          value: (decoded[2] as bigint).toString(),
          valueFormatted: ethers.formatUnits(decoded[2] as bigint, 18),
        },
        warnings: ["transferFrom – funds moving via allowance"],
      };
    }

    if (selector === SELECTORS.PERMIT) {
      const decoded = erc20Iface.decodeFunctionData("permit", input);
      const value = decoded[2] as bigint;
      const isUnlimited = value === MAX_UINT256;
      if (isUnlimited) warnings.push("UNLIMITED PERMIT – spender can drain entire token balance");
      return {
        selector,
        method: "permit",
        params: {
          owner: (decoded[0] as string).toLowerCase(),
          spender: (decoded[1] as string).toLowerCase(),
          value: value.toString(),
          deadline: (decoded[3] as bigint).toString(),
        },
        isUnlimitedApproval: isUnlimited,
        warnings: ["on-chain permit call detected", ...warnings],
      };
    }
  } catch {
    return {
      selector,
      method: methodName || "decode_error",
      params: { raw: input },
      warnings: ["Failed to decode calldata"],
    };
  }

  return null;
}

/**
 * Decode an ERC-20 event log.
 */
export function decodeLog(log: { topics: string[]; data: string }): DecodedLog | null {
  const topic0 = log.topics[0];
  if (!topic0) return null;

  const warnings: string[] = [];

  try {
    if (topic0 === TOPICS.APPROVAL) {
      const parsed = erc20Iface.parseLog({ topics: log.topics, data: log.data });
      if (!parsed) return null;
      const value = parsed.args[2] as bigint;
      const isUnlimited = value === MAX_UINT256;
      if (isUnlimited) warnings.push("UNLIMITED APPROVAL detected");
      return {
        eventName: "Approval",
        params: {
          owner: (parsed.args[0] as string).toLowerCase(),
          spender: (parsed.args[1] as string).toLowerCase(),
          value: value.toString(),
          valueFormatted: isUnlimited ? "MAX_UINT256 (unlimited)" : ethers.formatUnits(value, 18),
        },
        isUnlimitedApproval: isUnlimited,
        warnings,
      };
    }

    if (topic0 === TOPICS.TRANSFER) {
      const parsed = erc20Iface.parseLog({ topics: log.topics, data: log.data });
      if (!parsed) return null;
      return {
        eventName: "Transfer",
        params: {
          from: (parsed.args[0] as string).toLowerCase(),
          to: (parsed.args[1] as string).toLowerCase(),
          value: (parsed.args[2] as bigint).toString(),
          valueFormatted: ethers.formatUnits(parsed.args[2] as bigint, 18),
        },
        warnings,
      };
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Check if a value equals MAX_UINT256.
 */
export function isMaxUint256(value: string | bigint): boolean {
  try {
    return BigInt(value) === MAX_UINT256;
  } catch {
    return false;
  }
}
