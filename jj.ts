const { ethers } = require('ethers');
const axios = require('axios');

async function generatePackage() {
  // 1. Get live price (CoinGecko)
  const { data } = await axios.get(
    'https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd'
  );

  const price = BigInt(Math.floor(data.solana.usd * 100_000_000));

  // 2. Provider wallet
  const wallet = ethers.Wallet.createRandom();

  // 3. Solana entropy (blockhash)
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

  const entropyBase58 = slotResp.result.value.blockhash;

  const entropyHash = ethers.keccak256(ethers.toUtf8Bytes(entropyBase58));
  const entropyBytes = ethers.getBytes(entropyHash);
  // 4. Nonce & commit
  const nonce = ethers.hexlify(ethers.randomBytes(32));

  const commit = ethers.keccak256(
    ethers.concat([
      entropyBytes,
      ethers.toBeHex(price, 32),
      ethers.getBytes(nonce),
    ])
  );

  // 5. Ethereum anchor block (~ 24h old)
  const ethRpc = 'https://eth.llamarpc.com';
  const provider = new ethers.JsonRpcProvider(ethRpc);

  const current = await provider.getBlockNumber();
  const anchorNum = current - 7200;
  const anchorBlock = await provider.getBlock(anchorNum);

  // Build 96-byte temporal proof
  const rawEntropy = Uint8Array.from(entropyBytes);
  const rawCommit = Uint8Array.from(ethers.getBytes(commit));
  const rawNonce = Uint8Array.from(ethers.getBytes(nonce));

  const temporalProof = new Uint8Array(96);
  temporalProof.set(rawEntropy, 0);
  temporalProof.set(rawCommit, 32);
  temporalProof.set(rawNonce, 64);

  // Hash temporal proof (contract does this!)
  const temporalProofHash = ethers.keccak256(temporalProof);

  // Build message digest exactly like Solidity abi.encodePacked(...)
  const messageHash = ethers.solidityPackedKeccak256(
    ['uint256', 'bytes', 'string', 'uint256', 'bytes32', 'address'],
    [
      price,
      temporalProof,
      'ethereum',
      anchorNum,
      anchorBlock.hash,
      wallet.address,
    ]
  );

  console.log('JS messageHash:', messageHash);
  console.log('JS temporalProof len:', temporalProof.length);

  // Personal_sign over raw 32 bytes
  const sig = await wallet.signMessage(ethers.getBytes(messageHash));

  const signature = ethers.Signature.from(sig);

  const temporalProofHex =
    '0x' +
    Array.from(temporalProof)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

  const pkg = {
    price,
    temporalAnchorProofHex: temporalProofHex, // raw bytes (length 96)
    anchorChainId: 'ethereum',
    anchorBlockNum: BigInt(anchorNum),
    claimedBlockHash: anchorBlock.hash,
    v: signature.v,
    r: signature.r,
    s: signature.s,
    provider: wallet.address,
  };

  // --- Remix-ready tuple output ---
  // console.log(
  //   `(\n ${pkg.price},\n ${pkg.temporalAnchorProof},\n "ethereum",\n ${pkg.anchorBlockNum},\n ${pkg.claimedBlockHash},\n ${pkg.v},\n ${pkg.r},\n ${pkg.s},\n ${pkg.provider}\n)\n`
  // );

  console.log(
    `[\n ${Number(pkg.price)},\n "${pkg.temporalAnchorProofHex}",\n "${
      pkg.anchorChainId
    }",\n ${pkg.anchorBlockNum},\n "${pkg.claimedBlockHash}",\n ${pkg.v},\n "${
      pkg.r
    }",\n "${pkg.s}",\n "${pkg.provider}"\n]\n`
  );

  return pkg;
}

// run 3 providers
(async () => {
  console.log('\nGenerating 3 providers...\n');
  await generatePackage();
  await generatePackage();
  await generatePackage();
})();
