import next from "eslint-config-next";
const config = [...next, { ignores: [".next/**", "node_modules/**", "preview/**", "src/generated/**"] }];
export default config;
