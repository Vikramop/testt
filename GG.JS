const { ethers } = require('ethers');
const axios = require('axios');

async function generatePackage() {
  console.log('=== Provider Package ===');

  // 1. LIVE PRICE: CoinGecko API
  const { data } = await axios.get(
    'https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd'
  );
  const price = Math.floor(data.solana.usd * 100_000_000); // 8 decimals
  console.log(`SOL/USD: $${data.solana.usd}, uint256: ${price}`);

  // 2. FRESH WALLET each run
  const wallet = ethers.Wallet.createRandom();
  console.log(`Provider: ${wallet.address}`);

  // 3. TEMPORAL: LIVE Solana entropy
  const solanaRpc = 'https://api.mainnet-beta.solana.com';
  const slotResp = await fetch(solanaRpc, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'getLatestBlockhash',
      params: [{ commitment: 'finalized' }],
    }),
  }).then((r) => r.json());
  const entropy = slotResp.result.value.blockhash;
  console.log(`Entropy (Solana blockhash): ${entropy}`);

  // 4. NONCE + COMMIT
  const nonce = ethers.hexlify(ethers.randomBytes(32));
  const commit = ethers.keccak256(
    ethers.concat([
      ethers.toUtf8Bytes(entropy),
      ethers.toBeHex(price, 32),
      ethers.getBytes(nonce),
    ])
  );
  console.log(`Commit: ${commit}`);

  // 5. SYNC ANCHOR: Ethereum ~24h old block
  const ethRpc = 'https://eth.llamarpc.com'; // Public mainnet
  const provider = new ethers.JsonRpcProvider(ethRpc);
  const current = await provider.getBlockNumber();
  const anchorNum = current - 7200; // ~24h
  const anchorBlock = await provider.getBlock(anchorNum);
  console.log(`Anchor: Ethereum #${anchorNum}, hash ${anchorBlock.hash}`);

  // 6. SIGNING PAYLOAD (matches Solidity)
  const entropyHash = ethers.keccak256(ethers.toUtf8Bytes(entropy));

  const messageHash = ethers.solidityPackedKeccak256(
    ['uint256', 'bytes32', 'string', 'uint256', 'bytes32', 'address'],
    [
      price,
      ethers.concat([
        ethers.toUtf8Bytes(entropy),
        ethers.getBytes(commit),
        ethers.getBytes(nonce),
      ]), // temporalProof
      'ethereum',
      anchorNum,
      anchorBlock.hash,
      wallet.address,
    ]
  );

  // 7. SIGN
  const sig = await wallet.signMessage(ethers.getBytes(messageHash));
  const signature = ethers.Signature.from(sig);

  // 8. PACKAGE
  const pkg = {
    price,
    temporalAnchorProof: `0x${ethers
      .concat([
        ethers.getBytes(entropyHash),
        ethers.getBytes(commit),
        ethers.getBytes(nonce),
      ])
      .slice(2)}`,
    anchorChainId: 'ethereum',
    anchorBlockNum: anchorNum,
    claimedBlockHash: anchorBlock.hash,
    v: signature.v,
    r: signature.r,
    s: signature.s,
    provider: wallet.address,
  };

  console.log('PACKAGE:', JSON.stringify(pkg, null, 2));
  return pkg;
}

// generatePackage();

// Add at bottom of GG.JS:
(async () => {
  console.log('Generating 3 providers...\n');
  await generatePackage('A');
  await generatePackage('B');
  await generatePackage('C');
})();
