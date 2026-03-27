// ─── Uniswap V2 contract references ──────────────────────────────────────────
const UNISWAP_V2_FACTORY  = '0x5C69bEe701ef814a2B6a3EDD4B1652CB9cc5aA6f';
const WETH_USDC_PAIR      = '0xB4e16d0168e52d35CaCD2c6185b44281Ec28C9Dc'; // Uniswap V2 WETH/USDC
 
// ABI-encoded 4-byte selectors
const SEL_ALL_PAIRS_LENGTH = '0x574f2ba3'; // allPairsLength()
const SEL_GET_RESERVES     = '0x0902f1ac'; // getReserves()

module.exports = { UNISWAP_V2_FACTORY, WETH_USDC_PAIR, SEL_ALL_PAIRS_LENGTH, SEL_GET_RESERVES };