export type AddressType = 'legacy' | 'pq'

export type BlockProof = 'pow' | 'pos'

/** Network and activation fields from getpqinfo. */
export interface PqInfo {
	schema_version: number
	network: string
	genesis_hash: string
	atomic_units_per_coin: number
	chain: {
		height: number
		best_block_hash: string
		initial_block_download: boolean
		current_for_services: boolean
		pos_active: boolean
		next_block_height: number
		next_block_proof: BlockProof
		pq_spending_active: boolean
	}
	activation: {
		bond_rules_height: number
		pq_spending_height: number
		pos_height: number
	}
	addresses: {
		encoding: string
		hrp: string
		accepted_hrps: string[]
		single_key_script_type: string
		multisig_script_type: string
	}
	transactions: {
		pos_version: number
		pos_replay_marker: number
		pos_sighash_flag: number
	}
}

export interface PosCheckpoint {
	epoch: number
	final_pow: boolean
	slot: number
	hash: string
	height: number
}

/** Activation and checkpoint fields from getposinfo. */
export interface PosInfo {
	active: boolean
	current_height: number
	best_block_hash: string
	activation_height: number
	next_block_proof: BlockProof
	initial_block_download: boolean
	chain_current_for_services: boolean
	pq_spending_active: boolean
	slot_seconds: number
	epoch_slots: number
	latest_checkpoint: Partial<PosCheckpoint>
	latest_justified: Partial<PosCheckpoint>
	/** Core returns an empty object until it has a finalized checkpoint. */
	finalized: Partial<PosCheckpoint>
}

export interface SmsgIdentity {
	address: string
	publickey: string
	chatkey: string
	fingerprint: string
	encryption: string
	authentication: string
}

export interface SmsgSendOptions {
	daysRetention?: number
	testFee?: boolean
}

export type SmsgSendResult =
	| { result: 'Sent.'; msgid: string; txid: string; fee: number; post_quantum: true }
	| { result: 'Not Sent.'; fee: number; post_quantum: true }
	| { result: 'Send failed.'; error: string }
