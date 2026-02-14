import { createClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { tempoModerato } from "viem/chains";
import { Actions } from "viem/tempo";

const POLICY_ID = 395788n;

let cachedClient: ReturnType<typeof createClient> | null = null;

function getTempoClient() {
  if (cachedClient) {
    return cachedClient;
  }

  const rpcUrl = process.env.RPC_URL;
  const privateKeyRaw = process.env.PRIVATE_KEY;

  if (!rpcUrl) {
    throw new Error("RPC_URL is required");
  }

  if (!privateKeyRaw) {
    throw new Error("PRIVATE_KEY is required");
  }

  const privateKey = privateKeyRaw.startsWith("0x")
    ? privateKeyRaw
    : `0x${privateKeyRaw}`;

  const account = privateKeyToAccount(privateKey as `0x${string}`);

  cachedClient = createClient({
    account,
    chain: tempoModerato,
    transport: http(rpcUrl)
  });

  return cachedClient;
}

export async function addToWhitelist(address: string): Promise<string> {
  const client = getTempoClient();

  const hash = await Actions.policy.modifyWhitelist(client, {
    policyId: POLICY_ID,
    address: address as `0x${string}`,
    allowed: true
  });

  return hash;
}
