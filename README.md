```
____   _________________________   ________ ___________
\   \ /   /\_   _____/\______   \ /  _____/ \_   _____/
 \   Y   /  |    __)_  |       _//   \  ___  |    __)_
  \     /   |        \ |    |   \\    \_\  \ |        \ 2026 VERGE
   \___/   /_______  / |____|_  / \______  //_______  /
                   \/         \/         \/         \/
```
# A Node.js VERGE Client

<p align="left">
  <a href="https://github.com/vergecurrency/nodejs-verge/actions/workflows/node.js.yml">
  <img src="https://github.com/vergecurrency/nodejs-verge/actions/workflows/node.js.yml/badge.svg">
  </a>
</p>

Node.js and TypeScript JSON-RPC client for Verge Core. Originally based on the Kapitalize Bitcoin client.

## Requirements

Node.js 20 or newer and a running [Verge Core](https://github.com/vergecurrency/verge) node with JSON-RPC enabled. Use the updated [Verge Core v27.1.0 release](https://github.com/vergecurrency/verge/releases/tag/v27.1.0) or a compatible later release for the PQPoS and PQ secure messaging examples.

```sh
npm install @vergecurrency/nodejs-verge
```

## Connect to a node

```js
const { Client } = require('@vergecurrency/nodejs-verge')

const verge = new Client({
  host: '127.0.0.1',
  port: 20102,
  user: process.env.VERGE_RPC_USER,
  pass: process.env.VERGE_RPC_PASSWORD,
})

async function main() {
  console.log(await verge.call('getblockchaininfo'))
}

main().catch(console.error)
```

`Client.call(command, ...params)` sends positional arguments to JSON-RPC. TypeScript checks the command name, and `verge.getCommands()` returns the client catalog at runtime. RPC failures reject with an `RPCError` carrying the node's error code when the node supplies one. The node version, enabled modules, loaded wallet, and chain state determine which operations are available.

## Legacy and post-quantum payments

Run these examples with a loaded wallet. The following snippets assume an async function.

```js
const legacyAddress = await verge.getNewAddress('legacy deposits', 'legacy')
const pqAddress = await verge.getNewPqAddress('PQ deposits')
const info = await verge.getPqInfo()

console.log(info.chain.pq_spending_active, info.addresses.hrp)
const txid = await verge.call('sendtoaddress', pqAddress, 1.25)
```

`getNewAddress(label, 'pq')` also requests a PQ address. Omitting the address type uses the wallet's default. New PQ-first wallets can default to PQ when spending rules are active, so pass `'legacy'` if your integration needs a legacy address. The default PQ prefixes are `vergeqx1` on mainnet, `vergeqxtest1` on testnet, and `vergeqxreg1` on regtest. Back up the complete wallet with `backupwallet` after creating PQ keys or registering wallet multisig policies.

Mainnet PQ spending rules activate at height **9,759,120** and PoS begins at **9,780,000**. Legacy addresses and existing UTXOs remain usable. Transactions entering PoS blocks must use the replay-protected transaction format, including transactions that spend legacy inputs. For raw transactions, use the upgraded node's `createrawtransaction`, `fundrawtransaction`, `signrawtransactionwithwallet`, and `sendrawtransaction` RPCs. This client passes the raw hex between calls and delegates transaction encoding and signing to Core. For native PQ multisig, use `createpqmultisig` or `addpqmultisigaddress` with the signers' PQ addresses and combine partial signatures with `combinerawtransaction`.

## Staking and finality

`verge.getPosInfo()` reports activation, checkpoint, and finality data. Use `getstakinginfo` for local staking status and `listbonds` and `listunbondings` for wallet records. Use `createbond`, `unbond`, and `setstaking` to manage staking through Core.

```js
async function isFinalized(height, blockHash) {
  const { active, finalized } = await verge.getPosInfo()
  return active &&
    typeof finalized.height === 'number' &&
    height <= finalized.height &&
    (await verge.call('getblockhash', height)) === blockHash
}
```

Pass the height and hash of the block containing the deposit or withdrawal, using the same synced node for both queries. An empty `finalized` object means the node has no finalized checkpoint yet. A confirmation count measures depth and can grow while finality is paused.

## Secure messaging (SMSG)

Enable secure messaging on the node with `-smsg=1` or `verge.call('smsgenable', walletName)` if it is currently disabled. Core uses one wallet for SMSG. Use a funded, unlocked wallet to send paid messages. The receiving party must share their full `QXchat1` chatkey, passed as `recipientChatKey` below. Verify the fingerprint with the recipient over an authenticated channel before using their chatkey.

```js
const sender = await verge.createSmsgIdentity('support chat')
console.log(await verge.getSmsgPublicKey(sender.address))

const quote = await verge.sendSmsg(sender.address, recipientChatKey, 'Hello', {
  testFee: true,
})
if (quote.result === 'Not Sent.') {
  console.log('Quoted marker fee in XVG:', quote.fee)
  const sent = await verge.sendSmsg(sender.address, recipientChatKey, 'Hello')
  if (sent.result === 'Send failed.') throw new Error(sent.error)
  if (sent.result === 'Sent.') console.log(sent.msgid, sent.txid)
}
const inbox = await verge.call('smsginbox', 'all')
```

`sendSmsg` uses paid messaging and defaults to 31 days of retention. Core broadcasts a funding transaction on send and requires it to be confirmed before the recipient can receive the message. Use `smsgaddaddress` to pin a verified contact and send to their messaging address instead of supplying the chatkey on each call. Back up the wallet after creating a messaging identity.

## Commands

The client catalog includes legacy commands and the PQPoS and SMSG additions in Verge Core v27.1.0. Use `verge.call('help', command)` to check syntax and availability on your installed node. Convenience methods `getBalance`, `getInfo`, `getPeerInfo`, and `unlockWallet` remain available.

<!-- RPC_COMMANDS_START -->
| Command | Description |
| --- | --- |
| `abandontransaction` | Marks an unconfirmed wallet transaction and its descendants as abandoned. |
| `abortrescan` | Stops an active wallet blockchain rescan. |
| `addmultisigaddress` | Adds a multisignature address to the wallet. |
| `addnode` | Adds, removes, or attempts a connection to a peer. |
| `addpqmultisigaddress` | Registers a native PQ multisig policy in the wallet. |
| `addwitnessaddress` | Adds a witness version of an existing wallet address. |
| `backupwallet` | Safely copies the current wallet file to a destination. |
| `bumpfee` | Creates a replacement transaction with a higher fee. |
| `clearbanned` | Clears all manually banned peers. |
| `combinerawtransaction` | Combines partially signed variants of the same raw transaction. |
| `createbond` | Creates and broadcasts an explicit proof-of-stake bond. |
| `createmultisig` | Creates a multisignature address and redeem script. |
| `createpqmultisig` | Builds a native PQ multisig address, policy, and output script. |
| `createrawtransaction` | Builds an unsigned raw transaction from inputs and outputs. |
| `createwallet` | Creates and loads a new wallet. |
| `debuginfo` | Returns diagnostic information useful for debugging the daemon. |
| `decodeblock` | Decodes a serialized block into a readable JSON object. |
| `decoderawtransaction` | Decodes a serialized transaction into a readable JSON object. |
| `decodescript` | Decodes a hexadecimal script and describes its addresses and type. |
| `disconnectnode` | Disconnects a peer by address or node ID. |
| `dumpprivkey` | Reveals the private key for a wallet address. |
| `dumpwallet` | Exports all wallet keys in a human-readable dump file. |
| `echo` | Returns supplied arguments for RPC testing. |
| `echojson` | Returns supplied JSON values for RPC testing. |
| `encryptwallet` | Encrypts the wallet with a passphrase. |
| `estimatefee` | Estimates the fee rate needed for confirmation within a target. |
| `estimaterawfee` | Returns raw fee-estimation data for multiple time horizons. |
| `estimatesmartfee` | Estimates a suitable fee rate for a confirmation target. |
| `exportstealthaddress` | Exports the secrets associated with a stealth address. |
| `flushsmgsdb` | Wipes stored and queued secure messages while preserving SMSG keys. |
| `fundrawtransaction` | Adds wallet inputs and change to a raw transaction. |
| `generate` | Immediately mines blocks to a wallet-generated address. |
| `generatestake` | Evaluates wallet bonds and submits a proof-of-stake block when eligible. |
| `generatetoaddress` | Immediately mines blocks to a specified address. |
| `getaccount` | Returns the deprecated account associated with an address. |
| `getaccountaddress` | Returns the current receiving address for a deprecated account. |
| `getaddednodeinfo` | Returns information about manually added peers. |
| `getaddressesbyaccount` | Lists addresses assigned to a deprecated account. |
| `getaddressesbylabel` | Returns wallet addresses associated with a label. |
| `getaddressinfo` | Returns detailed wallet and script information for an address. |
| `getallnetworkhashps` | Returns estimated network hash rates for all mining algorithms. |
| `getbalance` | Returns the wallet balance subject to confirmation and watch-only options. |
| `getbestblockhash` | Returns the hash of the current best block. |
| `getblock` | Returns a block by hash, optionally with decoded transaction data. |
| `getblockchaininfo` | Returns chain state, verification progress, and deployment information. |
| `getblockcount` | Returns the current best-chain height. |
| `getblockhash` | Returns the block hash at a given height. |
| `getblockheader` | Returns a block header by hash. |
| `getblockstats` | Computes statistics for a block. |
| `getblocktemplate` | Returns data needed to construct a block or validate a proposal. |
| `getbondinfo` | Returns staking credentials and status for a specified bond outpoint. |
| `getchaintips` | Lists known chain tips and their statuses. |
| `getchaintxstats` | Returns transaction-rate statistics for a chain window. |
| `getconnectioncount` | Returns the number of peer connections. |
| `getdifficulty` | Returns the current proof-of-work difficulty. |
| `getinfo` | Returns legacy summary information about the node and wallet. |
| `getmemoryinfo` | Returns information about the node's memory allocator. |
| `getmempoolancestors` | Returns in-mempool ancestors of a transaction. |
| `getmempooldescendants` | Returns in-mempool descendants of a transaction. |
| `getmempoolentry` | Returns mempool data for a transaction. |
| `getmempoolinfo` | Returns aggregate mempool state and usage. |
| `getmininginfo` | Returns mining-related node and chain information. |
| `getnettotals` | Returns total network bytes sent and received. |
| `getnetworkhashps` | Estimates the network hash rate for an algorithm and height. |
| `getnetworkinfo` | Returns peer-to-peer networking state and configuration. |
| `getnewaddress` | Generates a wallet receiving address with an optional legacy or PQ address type. |
| `getnewpqaddress` | Generates a wallet receiving address for an ML-DSA-44 key. |
| `getnewstealthaddress` | Generates a new wallet stealth address. |
| `getnodeaddresses` | Returns known peer addresses from the address manager. |
| `getpeerinfo` | Returns detailed information about connected peers. |
| `getposbonds` | Lists chain-wide PoS bond records with optional filtering and pagination. |
| `getposinfo` | Returns PoS activation, stake, voting, and checkpoint finality state. |
| `getposnetworkstats` | Reports PoS consensus, participation, and network health. |
| `getpospoolinfo` | Reports PoS vote and evidence pool state. |
| `getposutxostats` | Reports categorized UTXO statistics from the optional PoS UTXO index. |
| `getpqinfo` | Returns versioned PQ and PoS network capabilities and activation status. |
| `getrawchangeaddress` | Generates a new wallet address reserved for change. |
| `getrawmempool` | Returns transaction IDs or verbose entries from the mempool. |
| `getrawtransaction` | Returns raw or decoded transaction data by transaction ID. |
| `getreceivedbyaccount` | Returns the amount received by a deprecated account. |
| `getreceivedbyaddress` | Returns the amount received by an address. |
| `getreceivedbylabel` | Returns the amount received by a wallet label. |
| `getstakinginfo` | Returns the wallet's proof-of-stake operating state. |
| `gettransaction` | Returns detailed wallet information for a transaction. |
| `gettxout` | Returns an unspent transaction output. |
| `gettxoutproof` | Creates a proof that transactions are included in a block. |
| `gettxoutsetinfo` | Returns statistics about the unspent transaction output set. |
| `getunconfirmedbalance` | Returns the wallet's unconfirmed balance. |
| `getwalletinfo` | Returns wallet state, balances, and key-pool information. |
| `help` | Lists RPC commands or displays help for one command. |
| `importaddress` | Imports an address or script as watch-only. |
| `importmulti` | Imports multiple addresses, scripts, or keys in one request. |
| `importprivkey` | Imports a private key into the wallet. |
| `importprunedfunds` | Imports a transaction and its inclusion proof into the wallet. |
| `importpubkey` | Imports a public key as watch-only. |
| `importstealthaddress` | Imports a stealth address from scan and spend secrets. |
| `importwallet` | Imports keys from a wallet dump file. |
| `invalidateblock` | Marks a block invalid and reorganizes away from it. |
| `keypoolrefill` | Refills the wallet's key pool. |
| `listaccounts` | Lists deprecated accounts and their balances. |
| `listaddressgroupings` | Lists wallet addresses that are likely controlled together. |
| `listbanned` | Lists manually banned peers. |
| `listbonds` | Lists bonds controlled or tracked by the selected wallet. |
| `listlabels` | Lists wallet labels, optionally filtered by purpose. |
| `listlockunspent` | Lists outputs temporarily locked against spending. |
| `listreceivedbyaccount` | Lists amounts received by deprecated account. |
| `listreceivedbyaddress` | Lists amounts received by wallet address. |
| `listreceivedbylabel` | Lists amounts received by wallet label. |
| `listsinceblock` | Lists wallet transactions since a specified block. |
| `liststealthaddresses` | Lists stealth addresses stored in the wallet. |
| `listtransactions` | Lists recent wallet transactions. |
| `listunbondings` | Lists wallet unbonding outputs and their spendability. |
| `listunspent` | Lists wallet unspent transaction outputs. |
| `listwallets` | Lists currently loaded wallets. |
| `loadwallet` | Loads an existing wallet file. |
| `lockunspent` | Locks or unlocks selected outputs for spending. |
| `logging` | Gets or changes active logging categories. |
| `move` | Moves balance between deprecated wallet accounts. |
| `ping` | Queues a ping to connected peers. |
| `preciousblock` | Treats a block as preferred when selecting among equal-work chains. |
| `prioritisetransaction` | Adjusts a mempool transaction's mining priority or fee delta. |
| `pruneblockchain` | Deletes old block files up to a specified height or time. |
| `reconsiderblock` | Clears invalid status from a block and its descendants. |
| `removeprunedfunds` | Removes a previously imported pruned transaction from the wallet. |
| `rescanblockchain` | Rescans a block range for wallet transactions. |
| `resendwallettransactions` | Rebroadcasts unconfirmed wallet transactions. |
| `reserializeblock` | Re-serializes supplied block data using the daemon's block format. |
| `savemempool` | Writes the current mempool to disk. |
| `sendfrom` | Sends XVG from a deprecated wallet account. |
| `sendmany` | Sends XVG to multiple recipients in one transaction. |
| `sendrawtransaction` | Submits a signed raw transaction to the node and network. |
| `sendtoaddress` | Sends XVG to an address. |
| `sendtostealthaddress` | Sends XVG to a stealth address. |
| `setaccount` | Assigns an address to a deprecated wallet account. |
| `setalgo` | Selects the proof-of-work mining algorithm. |
| `setban` | Adds or removes a peer ban. |
| `sethdseed` | Sets or generates the wallet's hierarchical deterministic seed. |
| `setlabel` | Assigns a label to a wallet address. |
| `setmocktime` | Sets the node's mock clock for regression testing. |
| `setnetworkactive` | Enables or disables all peer-to-peer network activity. |
| `setstaking` | Persistently enables or disables automatic proof-of-stake production. |
| `settxfee` | Sets the wallet transaction fee rate. |
| `signmessage` | Signs a message with the private key for a wallet address. |
| `signmessagewithprivkey` | Signs a message with a supplied private key. |
| `signrawtransaction` | Signs a raw transaction using available wallet or supplied keys. |
| `signrawtransactionwithkey` | Signs a raw transaction using supplied private keys. |
| `signrawtransactionwithwallet` | Signs a raw transaction using wallet keys. |
| `smsg` | Views, updates, or deletes one secure message by message ID. |
| `smsgaddaddress` | Pins a contact address and its verified PQ chatkey. |
| `smsgaddlocaladdress` | Enables secure-message reception on a wallet address. |
| `smsgbuckets` | Displays secure-message bucket statistics or contents. |
| `smsgdisable` | Disables secure messaging. |
| `smsgenable` | Enables secure messaging for a wallet. |
| `smsggetpubkey` | Returns the PQ chatkey and fingerprint for a local identity or pinned contact. |
| `smsgimportprivkey` | Imports a legacy messaging address key. Use smsgnewaddress to create a PQ identity. |
| `smsginbox` | Lists, filters, or clears received secure messages. |
| `smsginfo` | Returns secure-messaging runtime, storage, queue, and peer information. |
| `smsglocalkeys` | Lists and manages local secure-messaging keys. |
| `smsgnewaddress` | Creates a PQ messaging identity and enables receiving for it. |
| `smsgoptions` | Lists or changes secure-messaging options. |
| `smsgoutbox` | Lists, filters, or clears sent secure messages. |
| `smsgpurge` | Purges a secure message by message ID. |
| `smsgscanbuckets` | Rescans all messages in the secure-message bucket store. |
| `smsgscanchain` | Scans the blockchain for public keys used by secure messaging. |
| `smsgsend` | Sends or fee-tests a paid secure message. |
| `smsgsendanon` | Sends a paid anonymous encrypted message; this command is deprecated. |
| `smsgview` | Searches and displays secure messages by address, label, or date. |
| `stop` | Requests a graceful daemon shutdown. |
| `submitblock` | Submits a serialized block for validation. |
| `syncwithvalidationinterfacequeue` | Waits until queued validation callbacks have completed. |
| `testmempoolaccept` | Tests whether raw transactions would be accepted into the mempool. |
| `unbond` | Begins withdrawal of a wallet-owned proof-of-stake bond. |
| `uptime` | Returns the daemon's uptime in seconds. |
| `validateaddress` | Validates an address and returns information about it. |
| `verifychain` | Verifies blockchain database consistency. |
| `verifymessage` | Verifies a message signature against an address. |
| `verifytxoutproof` | Verifies a transaction inclusion proof and returns its transaction IDs. |
| `waitforblock` | Waits for a specific block hash or a timeout. |
| `waitforblockheight` | Waits for the chain to reach a block height or a timeout. |
| `waitfornewblock` | Waits for the next block or a timeout. |
| `walletlock` | Removes the wallet encryption key from memory and locks the wallet. |
| `walletpassphrase` | Unlocks an encrypted wallet for a limited time. |
| `walletpassphrasechange` | Changes the wallet encryption passphrase. |
<!-- RPC_COMMANDS_END -->

## Client options

| Option | Default | Description |
| --- | --- | --- |
| `host` | `localhost` | RPC hostname or IP address. |
| `port` | `20102` | RPC port. Set explicitly if using a custom port, testnet, or regtest. |
| `path` | `/` | Set to `/wallet/${encodeURIComponent(walletName)}` to select a loaded wallet. |
| `user`, `pass` | | Basic authentication credentials. These can also come from the Core RPC cookie. |
| `method` | `POST` | HTTP request method. |
| `headers` | | Additional HTTP headers. |
| `https` | `false` | Enable TLS when connecting through an HTTPS reverse proxy. |
| `ca` | | Trusted CA certificate for a proxy using a private CA. |
| `passphrasecallback` | | Callback for an RPC that requires an unlocked wallet. |

Core serves JSON-RPC over HTTP. For remote access over HTTPS, place a TLS reverse proxy in front of the RPC listener and set the client's `https` option to `true`. Wallet RPCs use the path set on the client, including any wallet unlock that the client performs.

### Wallet unlock callback

If Core returns a wallet-unlock-required error, the client invokes `passphrasecallback(command, args, callback)`, unlocks the wallet, and retries the original RPC. The timeout in seconds specifies how long the wallet remains unlocked and defaults to one second when omitted.

```js
const verge = new Client({
  user: process.env.VERGE_RPC_USER,
  pass: process.env.VERGE_RPC_PASSWORD,
  passphrasecallback: (_command, _args, callback) => {
    const passphrase = process.env.VERGE_WALLET_PASSPHRASE
    if (!passphrase) return callback(new Error('Wallet passphrase is unavailable'))
    callback(null, passphrase, 30)
  },
})
```

## Testing

```sh
npm ci
npm run lint
npm test
```

The GitHub Actions integration job runs the client against a fresh v27.1.0 regtest node and exercises the PoS activation at regtest height 1,500.

## Donate

[VERGE](https://vergecurrency.com) donation address is DHe3mTNQztY1wWokdtMprdeCKNoMxyThoV

Donations in [verge](https://vergecurrency.com) will be used for bounties, and holding. 
As a side note: I encourage all GitHub repository owners to post a donation address so 
their community can easily support development financially.



