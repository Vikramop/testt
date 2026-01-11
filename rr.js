const { ethers } = require('ethers');

// -------------------------
// YOUR 3 TUPLES
// -------------------------
const tuples = [
  {
    value: 13978000000n,
    payload:
      '0x5512be75ee1fc578e6789dda24bebd8f6b70079acbbdd80a72c5a2d4f4de1fa16a1feb943d700f7308d1d86d47ef7b327ed67fa28608239b35cdded923414852a29e6e3b4597b039330f0c5d0fb49aedd01c65d697a9bf36e24e3d4ac0c1a1e3',
    feed: 'ethereum',
    block: 24187790n,
    feedId:
      '0xb45e543fb02669d86592f5a82af0c5a09c1f581a2864032ed2b572eca950d744',
    v: 27,
    r: '0xb4bb71d426ab32d1f8b8cdd6585f34fc949a88599e840ccd09f08dbfdcb4c1a8',
    s: '0x18542a303ca808919d755d9ad8db6c5b2d0560d092ce59a4304b444e1b4fd485',
    signer: '0xc48501477fe521c564680816001435d465a00145',
  },
  {
    value: 13978000000n,
    payload:
      '0x26d2426867e661aac949983f6843d9935616283654c185a8c0fcf6a7e55867b3656543129752a9907ab83dbbe88d823684ab579dd0a22d1be19c93059d9be608c7451082d3df53ea4d3814e4ae428b7c6dacd9aef6c8590db844722336cb7475',
    feed: 'ethereum',
    block: 24187790n,
    feedId:
      '0xb45e543fb02669d86592f5a82af0c5a09c1f581a2864032ed2b572eca950d744',
    v: 27,
    r: '0xb5568f719ada0b4a61bf20368eac1df226ca531df8f2bcc1039314e48e695443',
    s: '0x043c8da15c021422255ccd25abaf6e71ccdf1af143eb603dd3fd8b3496b47abe',
    signer: '0x158b9178232F8f5b2F97fd009FD3F2d5Df4686BD',
  },
  {
    value: 13978000000n,
    payload:
      '0x269727471e13c76173daaa4cdee09160b56e8ecfc6c2ae2681953db1fca053df1d639c8089b643aaba07a16a3418f6a48a2e30b57ba7a6367a79db62a8a93441c01a61a24ff6b16462ff7dd2b67557893982a561fd365849efa443db4d385e20',
    feed: 'ethereum',
    block: 24187790n,
    feedId:
      '0xb45e543fb02669d86592f5a82af0c5a09c1f581a2864032ed2b572eca950d744',
    v: 27,
    r: '0x1390b8ece225eb0238ba00f677aa5cc1a4925abfe0281e593ea5e19bb182172b',
    s: '0x4a753ffdcbdc64c773f96599bc79ef0fa55a1bc881d7d03d56e789220edcb002',
    signer: '0xa6443A5E2cdF171FadebB06DEde46C73D9e3417a',
  },
];

// -------------------------
// VERIFY ALL SIGNATURES
// -------------------------
for (const t of tuples) {
  // 1. Recreate the raw solidity digest with ALL SIX fields
  const messageHash = ethers.solidityPackedKeccak256(
    ['uint256', 'bytes', 'string', 'uint256', 'bytes32', 'address'], // Added 'address'
    [t.value, t.payload, t.feed, t.block, t.feedId, t.signer] // Added t.signer
  );

  // 2. Wrap it with the Ethereum Signed Message prefix
  const ethSignedHash = ethers.hashMessage(ethers.getBytes(messageHash));

  // 3. Recover address
  const recovered = ethers.recoverAddress(ethSignedHash, {
    v: t.v,
    r: t.r,
    s: t.s,
  });

  console.log('\n-----------------------');
  console.log('Message Hash:', messageHash);
  console.log('Eth-Signed Hash:', ethSignedHash);
  console.log('Expected signer:', t.signer);
  console.log('Recovered signer:', recovered);

  if (recovered.toLowerCase() === t.signer.toLowerCase()) {
    console.log('✓ VALID signature\n');
  } else {
    console.log('❌ INVALID signature\n');
  }
}
