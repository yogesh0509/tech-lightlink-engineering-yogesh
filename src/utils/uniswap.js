const axios = require('axios');
const { EthMainnet } = require('../config/constant');

// ─── JSON-RPC helper ──────────────────────────────────────────────────────────
/**
 * Executes a read-only eth_call against the given contract on Ethereum mainnet.
 *
 * @param {string} to       - Contract address (checksummed or lowercase).
 * @param {string} data     - ABI-encoded calldata (4-byte selector + params).
 * @returns {Promise<string>} Raw hex result string returned by the node.
 */
async function ethCall(to, data) {
  const payload = {
    jsonrpc: '2.0',
    method:  'eth_call',
    params:  [{ to, data }, 'latest'],
    id:      1,
  };
 
  const { data: body } = await axios.post(EthMainnet, payload, {
    headers: { 'Content-Type': 'application/json' },
  });
 
  if (body.error) {
    throw new Error(`RPC error ${body.error.code}: ${body.error.message}`);
  }
 
  return body.result; // raw hex string, e.g. "0x000000...abc"
}
 
// ─── Decoding helpers ─────────────────────────────────────────────────────────
/**
 * Decodes a 32-byte ABI word (uint256) from a raw hex result string.
 * BigInt is used to avoid precision loss on large values.
 *
 * @param {string} hex - Raw "0x..." hex returned from eth_call.
 * @returns {BigInt}
 */
function decodeUint256(hex) {
  return BigInt(hex);
}
 
/**
 * Decodes the (uint112 reserve0, uint112 reserve1, uint32 blockTimestampLast)
 * tuple returned by IUniswapV2Pair.getReserves().
 *
 * Layout: each value is right-padded into a 32-byte slot.
 *   bytes 0–31   → reserve0
 *   bytes 32–63  → reserve1
 *   bytes 64–95  → blockTimestampLast
 *
 * @param {string} hex - Raw "0x..." hex (96 bytes = 192 hex chars + "0x" prefix).
 * @returns {{ reserve0: BigInt, reserve1: BigInt, blockTimestampLast: number }}
 */
function decodeReserves(hex) {
  const raw       = hex.slice(2);           // strip "0x"
  const reserve0  = BigInt('0x' + raw.slice(0,   64));
  const reserve1  = BigInt('0x' + raw.slice(64,  128));
  const tsLast    = parseInt(raw.slice(128, 192), 16);
  return { reserve0, reserve1, blockTimestampLast: tsLast };
}

module.exports = { ethCall, decodeUint256, decodeReserves };