import { createRequire } from "module";

const require = createRequire(import.meta.url);
const mod = require("./_bundle.cjs");

export default mod.default || mod;
