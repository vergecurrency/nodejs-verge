const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const { Client, RPCError } = require('../dist')

const integrationTest =
	process.env.VERGED_INTEGRATION === '1' ? test : test.skip

async function mine(client, count, address) {
	for (let remaining = count; remaining > 0; remaining -= 100) {
		const batch = Math.min(remaining, 100)
		assert.equal((await client.call('generatetoaddress', batch, address)).length, batch)
	}
}

async function stake(client) {
	const pos = await client.getPosInfo()
	const header = await client.call('getblockheader', pos.best_block_hash, true)
	const firstSlot = Math.floor(header.time / pos.slot_seconds) + 1
	for (let offset = 0; offset < 100; offset++) {
		await client.call('setmocktime', (firstSlot + offset) * pos.slot_seconds)
		try {
			return await client.call('generatestake')
		} catch (error) {
			if (!(error instanceof RPCError) || !error.message.includes('wallet has no eligible bond')) {
				throw error
			}
		}
	}
	assert.fail('No eligible staking slot found')
}

integrationTest('client handles legacy, PQ, staking, and paid messaging RPCs across activation', async () => {
	const cookieFile = process.env.VERGED_COOKIE_FILE
	assert.ok(cookieFile, 'VERGED_COOKIE_FILE must point to the RPC cookie')

	const cookie = fs.readFileSync(cookieFile, 'utf8').trim()
	const separator = cookie.indexOf(':')
	assert.notEqual(separator, -1, 'RPC cookie must contain user and password')

	const client = new Client({
		host: '127.0.0.1',
		port: Number(process.env.VERGED_RPC_PORT),
		user: cookie.slice(0, separator),
		pass: cookie.slice(separator + 1),
	})

	const blockchain = await client.call('getblockchaininfo')
	assert.equal(blockchain.chain, 'regtest')
	assert.equal(blockchain.blocks, 0)
	assert.equal(typeof (await client.call('uptime')), 'number')
	assert.equal((await client.getPosInfo()).active, false)
	assert.equal((await client.getPosInfo()).activation_height, 1500)

	const wallets = await client.call('listwallets')
	if (wallets.length === 0) {
		await client.call('createwallet', 'integration')
	}
	await client.call('setstaking', false)
	await client.call('setmocktime', Math.floor(Date.now() / 1000))
	await client.call('backupwallet', path.join(path.dirname(cookieFile), 'integration-backup.dat'))

	const mining = await client.getNewAddress('integration mining', 'legacy')
	const pqAddress = await client.getNewPqAddress('integration PQ')
	assert.match(pqAddress, /^vergeqxreg1/)
	const secondPqAddress = await client.getNewAddress('second PQ', 'pq')
	const multisig = await client.call('addpqmultisigaddress', 2, [pqAddress, secondPqAddress])
	assert.match(multisig.address, /^vergeqxreg1/)
	assert.equal(multisig.sigsrequired, 2)

	await mine(client, 721, mining)
	assert.ok((await client.getBalance()) > 0)
	const fundingTxid = await client.call('sendtoaddress', pqAddress, 5)
	await mine(client, 1, mining)
	const funded = await client.call('getrawtransaction', fundingTxid, 1)
	assert.ok(funded.confirmations >= 1)
	const pqOutput = funded.vout.find(output => output.scriptPubKey.addresses?.includes(pqAddress))
	assert.ok(pqOutput)
	assert.equal(pqOutput.scriptPubKey.type, 'pq_keyhash')

	const bond = await client.call('createbond', 2000)
	await mine(client, 1500 - 1 - await client.call('getblockcount'), mining)
	const bondInfo = await client.call('getbondinfo', bond.txid, bond.vout)
	assert.equal(bondInfo.credential_version, 2)
	const pq = await client.getPqInfo()
	assert.equal(pq.chain.height, 1499)
	assert.equal(pq.chain.next_block_proof, 'pos')
	assert.equal(pq.chain.pq_spending_active, true)

	const raw = await client.call('createrawtransaction', [
		{ txid: fundingTxid, vout: pqOutput.n },
	], { [mining]: 4 })
	const signed = await client.call('signrawtransactionwithwallet', raw)
	assert.equal(signed.complete, true)
	assert.equal((await client.call('decoderawtransaction', signed.hex)).version, pq.transactions.pos_version)
	const txid = await client.call('sendrawtransaction', signed.hex)

	const blockHash = await stake(client)
	const block = await client.call('getblock', blockHash)
	assert.equal(block.proof, 'pos')
	assert.equal(block.height, 1500)
	assert.ok(block.tx.includes(txid))
	const pos = await client.getPosInfo()
	assert.equal(pos.active, true)
	assert.deepEqual(pos.finalized, {})

	assert.equal((await client.call('smsginfo')).policy.paid_required, true)
	const sender = await client.createSmsgIdentity('sender')
	const recipient = await client.createSmsgIdentity('recipient')
	const publicKey = await client.getSmsgPublicKey(recipient.address)
	assert.match(publicKey.chatkey, /^QXchat1/)
	assert.equal(publicKey.fingerprint, recipient.fingerprint)

	const quote = await client.sendSmsg(sender.address, recipient.chatkey, 'PQ message', { testFee: true })
	assert.equal(quote.result, 'Not Sent.', quote.error)
	assert.ok(quote.fee > 0)
	const sent = await client.sendSmsg(sender.address, recipient.chatkey, 'PQ message')
	assert.equal(sent.result, 'Sent.', sent.error)
	assert.equal(sent.post_quantum, true)
	const fundingBlock = await client.call('getblock', await stake(client))
	assert.ok(fundingBlock.tx.includes(sent.txid))

	const outbox = await client.call('smsgoutbox', 'all')
	assert.ok(outbox.messages.some(message => message.msgid === sent.msgid))
})
