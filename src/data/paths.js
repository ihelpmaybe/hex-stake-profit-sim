import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, "../..");
export const DATA_DIR = path.join(ROOT, "data");

export const FILES = {
  ehexFulldata: path.join(DATA_DIR, "fulldataethereum.json"),
  phexFulldata: path.join(DATA_DIR, "fulldatapulsechain.json"),
  ehexUsd: path.join(DATA_DIR, "HEX-USD-1D.json"),
  ehexBtc: path.join(DATA_DIR, "HEX-BTC-1D.json"),
};
