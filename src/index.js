const express = require('express');
const morgan = require('morgan');
const cors = require('cors');
const path = require('path');
const killPort = require('kill-port');
const { UNISWAP_V2_FACTORY, WETH_USDC_PAIR, SEL_ALL_PAIRS_LENGTH, SEL_GET_RESERVES } = require('./contract/constant');
const { ethCall, decodeUint256, decodeReserves } = require('./utils/uniswap');

require('dotenv').config();

const app = express();
const PORT = parseInt(process.env.PORT, 10) || 3001;

const checkPort = async (port, maxPort = 65535) => {

    if (port > maxPort) {
        throw new Error("No available ports found");
    }

    try {
        await killPort(port, "tcp");
        await killPort(port, "udp");
        return port;
    } catch (err) {
        return checkPort(port + 1, maxPort);
    }
};

(async () => {
    const safePort = await checkPort(PORT);
    const getPort = (await import('get-port')).default; // dynamic import
    const final_port = await getPort({ port: safePort });

    console.log(`Port ${final_port} is free. Ready to start server.`);

    // Middleware
    app.use(cors({ origin: `http://localhost:${final_port}` }));
    app.use(express.json());
    app.use(morgan('dev'));

    // Routes
    app.use('/api/items', require('./routes/items'));
    app.use('/api/stats', require('./routes/stats'));

    require('./config/dbHandler.js').connect();

    /**
  * @route    GET /api/yogeshApiTest
  * @desc     Reads live state from two Uniswap V2 contracts on Ethereum Mainnet:
  *           (1) total pair count from the V2 Factory,
  *           (2) current WETH/USDC pool reserves via getReserves().
  *           Both calls are raw eth_call JSON-RPC requests to Infura.
  * @author   Yogesh Agrawal
  * @access   public
  * @param    {Request}  req  - Express request object. No body or query params needed.
  * @param    {Response} res  - Express response object.
  * @returns  {JSON}     {
  *             success: true,
  *             data: {
  *               factory:          string,  // Uniswap V2 Factory address
  *               totalPairs:       number,  // allPairsLength() result
  *               pair:             string,  // WETH/USDC pair address
  *               wethReserve:      string,  // reserve0 in ETH (18 dec)
  *               usdcReserve:      string,  // reserve1 in USDC (6 dec)
  *               blockTimestamp:   number,  // last block timestamp from reserves
  *             }
  *           }
  * @throws   500 on Infura RPC failure or contract revert.
  *
  * @example
  * curl -X GET http://localhost:3001/api/yogeshApiTest
  *
  * // Example response
  * {
  *   "success": true,
  *   "data": {
  *     "factory":        "0x5C69bEe701ef814a2B6a3EDD4B1652CB9cc5aA6",
  *     "totalPairs":     253847,
  *     "pair":           "0xB4e16d0168e52d35CaCD2c6185b44281Ec28C9Dc",
  *     "wethReserve":    "1423.847261093820000000",
  *     "usdcReserve":    "4521843.291044",
  *     "blockTimestamp": 1711500000
  *   }
  * }
  */
    app.get('/api/yogeshApiTest', async (req, res) => {
        try {
            // ── 1. Fetch total pair count from V2 Factory ──────────────────────────
            const rawPairCount = await ethCall(UNISWAP_V2_FACTORY, SEL_ALL_PAIRS_LENGTH);
            const totalPairs = Number(decodeUint256(rawPairCount));

            // ── 2. Fetch live reserves from the WETH/USDC V2 pair ─────────────────
            const rawReserves = await ethCall(WETH_USDC_PAIR, SEL_GET_RESERVES);
            const { reserve0, reserve1, blockTimestampLast } = decodeReserves(rawReserves);

            // Uniswap V2 WETH/USDC: token0 = USDC (6 dec), token1 = WETH (18 dec)
            // token ordering is determined by address sort at pair creation time.
            // USDC (0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48) < WETH (0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2)
            // so reserve0 = USDC, reserve1 = WETH.
            const usdcReserve = (reserve0 / BigInt(1e6)).toString()          // 6 decimals
                + '.' + String(reserve0 % BigInt(1e6)).padStart(6, '0');
            const wethReserve = (reserve1 / BigInt(1e18)).toString()          // 18 decimals
                + '.' + String(reserve1 % BigInt(1e18)).toString().padStart(18, '0');

            const result = {
                factory: UNISWAP_V2_FACTORY,
                totalPairs,
                pair: WETH_USDC_PAIR,
                tokens: 'token0=USDC (6 dec) / token1=WETH (18 dec)',
                usdcReserve,
                wethReserve,
                blockTimestamp: blockTimestampLast,
            };

            // ── 3. Print to console ────────────────────────────────────────────────
            console.log('\n── Uniswap V2 On-Chain Data ──────────────────────────────');
            console.log(`Factory          : ${result.factory}`);
            console.log(`Total V2 pairs   : ${result.totalPairs.toLocaleString()}`);
            console.log(`Pair (WETH/USDC) : ${result.pair}`);
            console.log(`USDC reserve     : ${result.usdcReserve} USDC`);
            console.log(`WETH reserve     : ${result.wethReserve} WETH`);
            console.log(`Block timestamp  : ${result.blockTimestamp}`);
            console.log('──────────────────────────────────────────────────────────\n');

            return res.status(200).json({ success: true, data: result });
        } catch (err) {
            console.error('[yogeshApiTest] Error:', err.message);
            return res.status(500).json({ success: false, error: err.message });
        }
    });

    // Serve static files in production
    if (process.env.NODE_ENV === 'production') {
        app.use(express.static('client/build'));
        app.get('*', (req, res) => {
            res.sendFile(path.resolve(__dirname, 'client', 'build', 'index.html'));
        });
    }

    // Start server
    app.listen(final_port, () => {
        console.log(`Backend running on http://localhost:${final_port}`);
    });
})();